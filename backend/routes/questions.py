from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from extensions import db
from database.models import User, Question, QuestionOption, Subject

questions_bp = Blueprint("questions", __name__)

@questions_bp.route("/", methods=["GET"])
@jwt_required()
def get_questions():
    """Get all questions"""
    questions = Question.query.order_by(Question.created_at.desc()).all()
    
    result = []
    for q in questions:
        options = [{"id": opt.id, "text": opt.option_text, "is_correct": opt.is_correct, "label": opt.option_label} 
                   for opt in q.options]
        
        result.append({
            "id": q.id,
            "question_text": q.question_text,
            "question_type": q.question_type,
            "marks": q.marks,
            "negative_marks": q.negative_marks,
            "difficulty": q.difficulty,
            "options": options
        })
    
    return jsonify(result), 200


@questions_bp.route("/", methods=["POST"])
@jwt_required()
def create_question():
    """Create a new question with options"""
    data = request.get_json() or {}
    
    question_text = data.get("question_text")
    question_type = data.get("question_type", "single_choice")
    marks = data.get("marks", 1)
    negative_marks = data.get("negative_marks", 0)
    difficulty = data.get("difficulty", "medium")
    options = data.get("options", [])   # list of {text, is_correct, label}

    if not question_text:
        return jsonify({"error": "question_text is required"}), 400

    if question_type not in ["single_choice", "multiple_choice", "true_false"]:
        return jsonify({"error": "Invalid question_type"}), 400

    # Create question
    question = Question(
        question_text=question_text,
        question_type=question_type,
        marks=marks,
        negative_marks=negative_marks,
        difficulty=difficulty
    )
    db.session.add(question)
    db.session.flush()  # get question.id

    # Create options
    for opt in options:
        option = QuestionOption(
            question_id=question.id,
            option_text=opt.get("text"),
            is_correct=opt.get("is_correct", False),
            option_label=opt.get("label")
        )
        db.session.add(option)

    db.session.commit()

    return jsonify({
        "message": "Question created successfully",
        "id": question.id
    }), 201