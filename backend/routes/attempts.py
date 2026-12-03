from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from database.models import Exam, ExamAttempt, User
from datetime import datetime, timezone, timedelta

attempts_bp = Blueprint("attempts", __name__)


@attempts_bp.route("/start/<exam_id>", methods=["POST"])
@jwt_required()
def start_attempt(exam_id):
    """Start a new exam attempt for the logged-in student"""
    user_id = get_jwt_identity()

    exam = Exam.objects(id=exam_id).first()
    if not exam:
        return jsonify({"error": "Exam not found"}), 404

    if exam.status != "published":
        return jsonify({"error": "Exam is not published"}), 400

    student = User.objects(id=user_id).first()
    if not student:
        return jsonify({"error": "User not found"}), 404

        # Already in progress?
    existing = ExamAttempt.objects(
        exam=exam,
        student=student,
        status="in_progress"
    ).first()

    if existing:
        now = datetime.now(timezone.utc)
        exp = existing.expires_at
        if exp is not None:
            if exp.tzinfo is None:
                exp = exp.replace(tzinfo=timezone.utc)
            # Expired in-progress attempt → close it, allow flow to create new or block if submitted
            if exp < now:
                existing.status = "auto_submitted"
                existing.submitted_at = now
                # optional: keep score 0 if never scored
                if existing.score is None:
                    existing.score = 0
                    existing.percentage = 0
                    existing.is_passed = False
                    existing.correct = 0
                    existing.incorrect = 0
                    existing.unanswered = len(exam.questions or [])
                existing.save()
                # fall through — will hit already_done or create new
            else:
                expires_str = exp.isoformat().replace("+00:00", "Z")
                if not expires_str.endswith("Z"):
                    expires_str += "Z"
                return jsonify({
                    "message": "Attempt already in progress",
                    "attempt_id": str(existing.id),
                    "expires_at": expires_str,
                }), 200
        else:
            # no expires_at — treat as dead
            existing.status = "auto_submitted"
            existing.submitted_at = now
            existing.save()

    # Block second attempt after submit
    already_done = ExamAttempt.objects(
        exam=exam,
        student=student,
        status__in=["submitted", "auto_submitted"]
    ).first()

    if already_done:
        return jsonify({
            "error": "You have already submitted this exam. Second attempt is not allowed."
        }), 400

    started_at = datetime.now(timezone.utc)
    expires_at = started_at + timedelta(minutes=exam.duration_minutes or 60)

    attempt = ExamAttempt(
        exam=exam,
        student=student,
        started_at=started_at,
        expires_at=expires_at,
        status="in_progress",
        answers={},
        proctoring_events=[],
        proctoring_warnings=0,
    )
    attempt.save()

    expires_str = expires_at.isoformat().replace("+00:00", "Z")
    if not expires_str.endswith("Z"):
        expires_str += "Z"

    return jsonify({
        "message": "Exam started",
        "attempt_id": str(attempt.id),
        "expires_at": expires_str,
        "duration_minutes": exam.duration_minutes,
    }), 201


@attempts_bp.route("/<attempt_id>/questions", methods=["GET"])
@jwt_required()
def get_attempt_questions(attempt_id):
    """Get questions for an ongoing attempt (without correct answers)"""
    user_id = get_jwt_identity()

    attempt = ExamAttempt.objects(id=attempt_id).first()
    if not attempt:
        return jsonify({"error": "Attempt not found"}), 404

    if str(attempt.student.id) != str(user_id):
        return jsonify({"error": "Unauthorized"}), 403

    if attempt.status != "in_progress":
        return jsonify({"error": "Attempt is not in progress"}), 400

    exam = attempt.exam
    questions = []

    for q in exam.questions:
        options = []
        for opt in q.options:
            options.append({
                "label": opt.label,
                "text": opt.text,
            })
        questions.append({
            "order": q.order,
            "question_text": q.question_text,
            "marks": q.marks,
            "options": options,
        })

    questions.sort(key=lambda x: x["order"] or 0)

    return jsonify({
        "attempt_id": str(attempt.id),
        "exam_title": exam.title,
        "questions": questions,
    }), 200


@attempts_bp.route("/<attempt_id>/answer", methods=["POST"])
@jwt_required()
def save_answer(attempt_id):
    """Save / update an answer for a question"""
    user_id = get_jwt_identity()
    data = request.get_json() or {}

    attempt = ExamAttempt.objects(id=attempt_id).first()
    if not attempt:
        return jsonify({"error": "Attempt not found"}), 404

    if str(attempt.student.id) != str(user_id):
        return jsonify({"error": "Unauthorized"}), 403

    if attempt.status != "in_progress":
        return jsonify({"error": "Attempt is not in progress"}), 400

    now = datetime.now(timezone.utc)
    exp = attempt.expires_at
    if exp.tzinfo is None:
        exp = exp.replace(tzinfo=timezone.utc)
    if exp < now:
        return jsonify({"error": "Time is over"}), 400

    question_order = data.get("question_order")
    selected_label = data.get("selected_label")

    if question_order is None or not selected_label:
        return jsonify({
            "error": "question_order and selected_label are required"
        }), 400

    answers = dict(attempt.answers or {})
    answers[str(question_order)] = selected_label
    attempt.answers = answers
    attempt.save()

    return jsonify({"message": "Answer saved"}), 200


@attempts_bp.route("/<attempt_id>/submit", methods=["POST"])
@jwt_required()
def submit_attempt(attempt_id):
    """Submit the exam and calculate score"""
    user_id = get_jwt_identity()

    attempt = ExamAttempt.objects(id=attempt_id).first()
    if not attempt:
        return jsonify({"error": "Attempt not found"}), 404

    if str(attempt.student.id) != str(user_id):
        return jsonify({"error": "Unauthorized"}), 403

    if attempt.status != "in_progress":
        return jsonify({"error": "Attempt already submitted"}), 400

    exam = attempt.exam
    answers = attempt.answers or {}

    correct = 0
    incorrect = 0
    unanswered = 0
    score = 0

    for q in exam.questions:
        order_key = str(q.order)
        selected = answers.get(order_key)

        if not selected:
            unanswered += 1
            continue

        correct_label = None
        for opt in q.options:
            if opt.is_correct:
                correct_label = opt.label
                break

        if selected == correct_label:
            correct += 1
            score += q.marks or 1
        else:
            incorrect += 1

    total_marks = exam.total_marks or 1
    percentage = round((score / total_marks) * 100, 2) if total_marks > 0 else 0
    is_passed = percentage >= 40

    attempt.status = "submitted"
    attempt.submitted_at = datetime.now(timezone.utc)
    attempt.score = score
    attempt.percentage = percentage
    attempt.is_passed = is_passed
    attempt.correct = correct
    attempt.incorrect = incorrect
    attempt.unanswered = unanswered
    attempt.save()

    return jsonify({
        "message": "Exam submitted successfully",
        "score": score,
        "percentage": percentage,
        "is_passed": is_passed,
        "correct": correct,
        "incorrect": incorrect,
        "unanswered": unanswered,
        "total_marks": total_marks,
    }), 200


@attempts_bp.route("/my-results", methods=["GET"])
@jwt_required()
def my_results():
    """Student: list their past exam attempts / results"""
    user_id = get_jwt_identity()
    student = User.objects(id=user_id).first()
    if not student:
        return jsonify({"error": "User not found"}), 404

    attempts = ExamAttempt.objects(
        student=student,
        status__in=["submitted", "auto_submitted"]
    ).order_by("-submitted_at")

    result = []
    for a in attempts:
        exam = a.exam
        result.append({
            "attempt_id": str(a.id),
            "exam_id": str(exam.id) if exam else None,  # REQUIRED
            "exam_title": exam.title if exam else "Unknown",
            "exam_code": exam.exam_code if exam else None,
            "score": a.score,
            "percentage": a.percentage,
            "is_passed": a.is_passed,
            "correct": a.correct,
            "incorrect": a.incorrect,
            "unanswered": a.unanswered,
            "total_marks": exam.total_marks if exam else None,
            "submitted_at": a.submitted_at.isoformat() + "Z" if a.submitted_at else None,
            "status": a.status,
        })

    return jsonify(result), 200


@attempts_bp.route("/all-results", methods=["GET"])
@jwt_required()
def all_results():
    """Exam setter / admin: list all submitted attempts"""
    user_id = get_jwt_identity()
    user = User.objects(id=user_id).first()

    if not user or user.role not in ("exam_setter", "super_admin"):
        return jsonify({"error": "Unauthorized"}), 403

    attempts = ExamAttempt.objects(
        status__in=["submitted", "auto_submitted"]
    ).order_by("-submitted_at")

    result = []
    for a in attempts:
        exam = a.exam
        student = a.student
        result.append({
            "attempt_id": str(a.id),
            "exam_title": exam.title if exam else "Unknown",
            "exam_code": exam.exam_code if exam else None,
            "student_name": student.full_name if student else "Unknown",
            "student_email": student.email if student else None,
            "score": a.score,
            "percentage": a.percentage,
            "is_passed": a.is_passed,
            "correct": a.correct,
            "incorrect": a.incorrect,
            "unanswered": a.unanswered,
            "total_marks": exam.total_marks if exam else None,
            "submitted_at": a.submitted_at.isoformat() + "Z" if a.submitted_at else None,
            "status": a.status,
            "proctoring_warnings": a.proctoring_warnings or 0,
        })

    return jsonify(result), 200


@attempts_bp.route("/<attempt_id>/result", methods=["GET"])
@jwt_required()
def get_attempt_result(attempt_id):
    """Student or admin: view one attempt result"""
    user_id = get_jwt_identity()
    user = User.objects(id=user_id).first()
    if not user:
        return jsonify({"error": "User not found"}), 404

    attempt = ExamAttempt.objects(id=attempt_id).first()
    if not attempt:
        return jsonify({"error": "Result not found"}), 404

    if attempt.status not in ("submitted", "auto_submitted"):
        return jsonify({"error": "Exam not submitted yet"}), 400

    if user.role == "student" and str(attempt.student.id) != str(user.id):
        return jsonify({"error": "Unauthorized"}), 403

    exam = attempt.exam
    student = attempt.student

    return jsonify({
        "attempt_id": str(attempt.id),
        "exam_title": exam.title if exam else "Unknown",
        "exam_code": exam.exam_code if exam else None,
        "student_name": student.full_name if student else "Unknown",
        "student_email": student.email if student else None,
        "score": attempt.score,
        "percentage": attempt.percentage,
        "is_passed": attempt.is_passed,
        "correct": attempt.correct,
        "incorrect": attempt.incorrect,
        "unanswered": attempt.unanswered,
        "total_marks": exam.total_marks if exam else None,
        "submitted_at": attempt.submitted_at.isoformat() + "Z" if attempt.submitted_at else None,
        "status": attempt.status,
        "proctoring_warnings": attempt.proctoring_warnings or 0,
        "proctoring_events": attempt.proctoring_events or [],
    }), 200


@attempts_bp.route("/analytics/summary", methods=["GET"])
@jwt_required()
def analytics_summary():
    """Exam setter: overall stats, optional ?exam_id= filter"""
    user_id = get_jwt_identity()
    user = User.objects(id=user_id).first()
    if not user or user.role not in ("exam_setter", "super_admin"):
        return jsonify({"error": "Unauthorized"}), 403

    exam_id = request.args.get("exam_id")

    all_attempts = list(
        ExamAttempt.objects(status__in=["submitted", "auto_submitted"])
    )
    exams = list(Exam.objects())

    if exam_id:
        attempts = [
            a for a in all_attempts
            if a.exam and str(a.exam.id) == str(exam_id)
        ]
        exams_for_table = [e for e in exams if str(e.id) == str(exam_id)]
    else:
        attempts = all_attempts
        exams_for_table = exams

    total_attempts = len(attempts)
    total_exams = len(exams) if not exam_id else (1 if exams_for_table else 0)
    passed = sum(1 for a in attempts if a.is_passed)
    failed = total_attempts - passed

    avg_percentage = 0
    if total_attempts > 0:
        avg_percentage = round(
            sum((a.percentage or 0) for a in attempts) / total_attempts, 1
        )

    pass_rate = 0
    if total_attempts > 0:
        pass_rate = round((passed / total_attempts) * 100, 1)

    buckets = {"0-39": 0, "40-59": 0, "60-79": 0, "80-100": 0}
    for a in attempts:
        p = a.percentage or 0
        if p < 40:
            buckets["0-39"] += 1
        elif p < 60:
            buckets["40-59"] += 1
        elif p < 80:
            buckets["60-79"] += 1
        else:
            buckets["80-100"] += 1

    by_exam = []
    for exam in exams:
        exam_attempts = [
            a for a in all_attempts
            if a.exam and str(a.exam.id) == str(exam.id)
        ]
        n = len(exam_attempts)
        if n == 0:
            by_exam.append({
                "exam_id": str(exam.id),
                "title": exam.title,
                "exam_code": exam.exam_code,
                "attempts": 0,
                "avg_percentage": 0,
                "passed": 0,
                "failed": 0,
            })
            continue
        avg = round(sum((a.percentage or 0) for a in exam_attempts) / n, 1)
        p_count = sum(1 for a in exam_attempts if a.is_passed)
        by_exam.append({
            "exam_id": str(exam.id),
            "title": exam.title,
            "exam_code": exam.exam_code,
            "attempts": n,
            "avg_percentage": avg,
            "passed": p_count,
            "failed": n - p_count,
        })

    return jsonify({
        "total_exams": total_exams,
        "total_attempts": total_attempts,
        "passed": passed,
        "failed": failed,
        "avg_percentage": avg_percentage,
        "pass_rate": pass_rate,
        "score_distribution": [
            {"range": k, "count": v} for k, v in buckets.items()
        ],
        "by_exam": by_exam,
        "selected_exam_id": exam_id or "all",
    }), 200


@attempts_bp.route("/<attempt_id>/proctoring-event", methods=["POST"])
@jwt_required()
def log_proctoring_event(attempt_id):
    """Student: log a proctoring event during exam"""
    user_id = get_jwt_identity()
    attempt = ExamAttempt.objects(id=attempt_id).first()
    if not attempt:
        return jsonify({"error": "Attempt not found"}), 404

    if str(attempt.student.id) != str(user_id):
        return jsonify({"error": "Unauthorized"}), 403

    if attempt.status != "in_progress":
        return jsonify({"error": "Exam not in progress"}), 400

    data = request.get_json() or {}
    event_type = data.get("event_type")
    detail = data.get("detail", "")

    if not event_type:
        return jsonify({"error": "event_type required"}), 400

    event = {
        "type": event_type,
        "detail": detail,
        "at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
    }

    events = list(attempt.proctoring_events or [])
    events.append(event)
    attempt.proctoring_events = events
    attempt.proctoring_warnings = (attempt.proctoring_warnings or 0) + 1
    attempt.save()

    return jsonify({
        "message": "Event logged",
        "warnings": attempt.proctoring_warnings,
    }), 200