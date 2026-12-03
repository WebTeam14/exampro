from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from database.models import Exam, User, Question, QuestionOption
from datetime import datetime

exams_bp = Blueprint("exams", __name__)


@exams_bp.route("/", methods=["GET"])
@jwt_required()
def get_exams():
    """Get all exams"""
    exams = Exam.objects.order_by("-created_at")

    result = []
    for exam in exams:
        result.append({
            "id": str(exam.id),
            "title": exam.title,
            "exam_code": exam.exam_code,
            "duration_minutes": exam.duration_minutes,
            "total_marks": exam.total_marks,
            "total_questions": exam.total_questions,
            "status": exam.status,
            "start_time": exam.start_time.isoformat() if exam.start_time else None,
            "end_time": exam.end_time.isoformat() if exam.end_time else None,
        })

    return jsonify(result), 200


@exams_bp.route("/", methods=["POST"])
@jwt_required()
def create_exam():
    """Create a new exam with embedded questions"""
    data = request.get_json() or {}
    user_id = get_jwt_identity()

    title = data.get("title")
    exam_code = data.get("exam_code")
    duration_minutes = data.get("duration_minutes", 60)
    questions_data = data.get("questions", [])

    if not title or not exam_code:
        return jsonify({"error": "title and exam_code are required"}), 400

    if not questions_data or len(questions_data) == 0:
        return jsonify({"error": "At least one question is required"}), 400

    # Check if exam_code already exists
    if Exam.objects(exam_code=exam_code).first():
        return jsonify({"error": "Exam code already exists"}), 400

    # Build embedded questions
    embedded_questions = []
    total_marks = 0

    for index, q_data in enumerate(questions_data):
        question_text = q_data.get("question_text")
        marks = q_data.get("marks", 1)
        options = q_data.get("options", [])

        if not question_text or len(options) < 2:
            return jsonify({"error": f"Question {index + 1} is invalid"}), 400

        # Build options
        embedded_options = []
        correct_count = 0

        for opt in options:
            is_correct = bool(opt.get("is_correct", False))
            if is_correct:
                correct_count += 1

            embedded_options.append(
                QuestionOption(
                    label=opt.get("label"),
                    text=opt.get("text"),
                    is_correct=is_correct
                )
            )

        if correct_count != 1:
            return jsonify({"error": f"Question {index + 1} must have exactly one correct option"}), 400

        embedded_questions.append(
            Question(
                question_text=question_text,
                marks=marks,
                options=embedded_options,
                order=index + 1
            )
        )
        total_marks += marks

    # Find creator
    creator = User.objects(id=user_id).first()

    # Create Exam with embedded questions
    exam = Exam(
        title=title,
        exam_code=exam_code,
        duration_minutes=duration_minutes,
        status="draft",
        creator_id=creator,
        questions=embedded_questions,
        total_marks=total_marks,
        total_questions=len(embedded_questions)
    )
    exam.save()

    return jsonify({
        "message": "Exam created successfully",
        "id": str(exam.id),
        "exam_code": exam.exam_code,
        "total_questions": exam.total_questions,
        "total_marks": exam.total_marks
    }), 201


@exams_bp.route("/<exam_id>/publish", methods=["POST"])
@jwt_required()
def publish_exam(exam_id):
    """Publish an exam so students can see it"""
    exam = Exam.objects(id=exam_id).first()
    if not exam:
        return jsonify({"error": "Exam not found"}), 404

    exam.status = "published"
    exam.save()

    return jsonify({"message": "Exam published successfully"}), 200


@exams_bp.route("/published", methods=["GET"])
@jwt_required()
def get_published_exams():
    """Get only published exams (for students)"""
    exams = Exam.objects(status="published").order_by("-created_at")

    result = []
    for exam in exams:
        result.append({
            "id": str(exam.id),
            "title": exam.title,
            "exam_code": exam.exam_code,
            "duration_minutes": exam.duration_minutes,
            "total_marks": exam.total_marks,
            "total_questions": exam.total_questions,
        })

    return jsonify(result), 200

@exams_bp.route("/<exam_id>", methods=["GET"])
@jwt_required()
def get_exam(exam_id):
    """Get one exam with questions (for edit page)"""
    exam = Exam.objects(id=exam_id).first()
    if not exam:
        return jsonify({"error": "Exam not found"}), 404

    questions = []
    for q in exam.questions or []:
        options = []
        for opt in q.options or []:
            options.append({
                "label": opt.label,
                "text": opt.text,
                "is_correct": opt.is_correct,
            })
        questions.append({
            "question_text": q.question_text,
            "marks": q.marks,
            "order": q.order,
            "options": options,
        })

    return jsonify({
        "id": str(exam.id),
        "title": exam.title,
        "exam_code": exam.exam_code,
        "duration_minutes": exam.duration_minutes,
        "total_marks": exam.total_marks,
        "total_questions": exam.total_questions,
        "status": exam.status,
        "questions": questions,
    }), 200


@exams_bp.route("/<exam_id>", methods=["PUT"])
@jwt_required()
def update_exam(exam_id):
    """Update exam (draft always; published only if no attempts)"""
    from database.models import ExamAttempt

    user_id = get_jwt_identity()
    exam = Exam.objects(id=exam_id).first()
    if not exam:
        return jsonify({"error": "Exam not found"}), 404

    # Published + already attempted → block edit
    if exam.status == "published":
        has_attempts = ExamAttempt.objects(exam=exam).first()
        if has_attempts:
            return jsonify({
                "error": "Cannot edit: students have already attempted this exam. Unpublish first or create a new exam."
            }), 400

    data = request.get_json() or {}
    title = data.get("title")
    exam_code = data.get("exam_code")
    duration_minutes = data.get("duration_minutes", exam.duration_minutes)
    questions_data = data.get("questions", [])

    if not title or not exam_code:
        return jsonify({"error": "title and exam_code are required"}), 400

    if not questions_data:
        return jsonify({"error": "At least one question is required"}), 400

    # Unique exam_code (except this exam)
    other = Exam.objects(exam_code=exam_code, id__ne=exam.id).first()
    if other:
        return jsonify({"error": "Exam code already exists"}), 400

    embedded_questions = []
    total_marks = 0

    for index, q_data in enumerate(questions_data):
        question_text = q_data.get("question_text")
        marks = q_data.get("marks", 1)
        options = q_data.get("options", [])

        if not question_text or len(options) < 2:
            return jsonify({"error": f"Question {index + 1} is invalid"}), 400

        embedded_options = []
        correct_count = 0
        for opt in options:
            is_correct = bool(opt.get("is_correct", False))
            if is_correct:
                correct_count += 1
            embedded_options.append(
                QuestionOption(
                    label=opt.get("label"),
                    text=opt.get("text"),
                    is_correct=is_correct,
                )
            )

        if correct_count != 1:
            return jsonify({
                "error": f"Question {index + 1} must have exactly one correct option"
            }), 400

        embedded_questions.append(
            Question(
                question_text=question_text,
                marks=marks,
                options=embedded_options,
                order=index + 1,
            )
        )
        total_marks += marks

    exam.title = title
    exam.exam_code = exam_code
    exam.duration_minutes = duration_minutes
    exam.questions = embedded_questions
    exam.total_marks = total_marks
    exam.total_questions = len(embedded_questions)
    exam.save()

    return jsonify({
        "message": "Exam updated successfully",
        "id": str(exam.id),
        "exam_code": exam.exam_code,
    }), 200

@exams_bp.route("/<exam_id>/unpublish", methods=["POST"])
@jwt_required()
def unpublish_exam(exam_id):
    """Set exam back to draft so it can be edited"""
    exam = Exam.objects(id=exam_id).first()
    if not exam:
        return jsonify({"error": "Exam not found"}), 404

    exam.status = "draft"
    exam.save()

    return jsonify({"message": "Exam unpublished. You can edit it now."}), 200

@exams_bp.route("/<exam_id>", methods=["DELETE"])
@jwt_required()
def delete_exam(exam_id):
    """Delete an exam. Blocks delete if students have attempts (optional safety)."""
    from database.models import ExamAttempt

    exam = Exam.objects(id=exam_id).first()
    if not exam:
        return jsonify({"error": "Exam not found"}), 404

    # Safety: do not delete if someone already attempted
    has_attempts = ExamAttempt.objects(exam=exam).first()
    if has_attempts:
        return jsonify({
            "error": "Cannot delete: students have already attempted this exam. Unpublish and keep it for records, or contact admin."
        }), 400

    exam.delete()
    return jsonify({"message": "Exam deleted successfully"}), 200