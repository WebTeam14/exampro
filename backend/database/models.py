import mongoengine as db
from datetime import datetime
from werkzeug.security import generate_password_hash, check_password_hash

# ==================== Embedded Documents ====================

class QuestionOption(db.EmbeddedDocument):
    label = db.StringField(max_length=5)          # A, B, C, D
    text = db.StringField(required=True)
    is_correct = db.BooleanField(default=False)

class Question(db.EmbeddedDocument):
    question_text = db.StringField(required=True)
    marks = db.IntField(default=1)
    options = db.ListField(db.EmbeddedDocumentField(QuestionOption))
    order = db.IntField()

# ==================== Main Documents ====================

class User(db.Document):
    meta = {"collection": "users"}

    email = db.EmailField(required=True, unique=True)
    password_hash = db.StringField(required=True)
    full_name = db.StringField(required=True)
    role = db.StringField(choices=["super_admin", "exam_setter", "student"], default="student")
    is_active = db.BooleanField(default=True)
    created_at = db.DateTimeField(default=datetime.utcnow)

    def set_password(self, password):
        self.password_hash = generate_password_hash(password)

    def check_password(self, password):
        return check_password_hash(self.password_hash, password)

class Exam(db.Document):
    meta = {"collection": "exams"}

    title = db.StringField(required=True)
    exam_code = db.StringField(required=True, unique=True)
    duration_minutes = db.IntField(default=60)
    total_marks = db.IntField(default=0)
    total_questions = db.IntField(default=0)
    status = db.StringField(choices=["draft", "published", "closed"], default="draft")
    
    # Creator
    creator_id = db.ReferenceField(User)
    
    # Questions are embedded (this is the key change)
    questions = db.ListField(db.EmbeddedDocumentField(Question))
    
    created_at = db.DateTimeField(default=datetime.utcnow)
    start_time = db.DateTimeField()
    end_time = db.DateTimeField()

class ExamAttempt(db.Document):
    meta = {"collection": "exam_attempts"}

    exam = db.ReferenceField(Exam, required=True)
    student = db.ReferenceField(User, required=True)
    
    started_at = db.DateTimeField(default=datetime.utcnow)
    expires_at = db.DateTimeField()
    submitted_at = db.DateTimeField()
    status = db.StringField(choices=["in_progress", "submitted", "auto_submitted"], default="in_progress")
    
    # Answers: { question_index: selected_option_label }
    answers = db.DictField()
    
    score = db.FloatField(default=0)
    percentage = db.FloatField(default=0)
    is_passed = db.BooleanField(default=False)
    correct = db.IntField(default=0)
    incorrect = db.IntField(default=0)
    unanswered = db.IntField(default=0)

    proctoring_events = db.ListField(db.DictField(), default=list)
    proctoring_warnings = db.IntField(default=0)