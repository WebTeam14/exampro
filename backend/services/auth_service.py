from database.models import User

def register_user(email, password, full_name, role="student", **extra):
    """Register a new user with the given role."""
    email = email.lower().strip()

    # Check if email already exists
    if User.objects(email=email).first():
        return None, "Email already registered"

    if role not in ("student", "exam_setter", "super_admin"):
        return None, "Invalid role"

    user = User(
        email=email,
        full_name=full_name.strip(),
        role=role
    )
    user.set_password(password)
    user.save()

    return user, None


def authenticate_user(email, password):
    """Check email + password and return the user if valid."""
    user = User.objects(email=email.lower().strip()).first()
    if user and user.check_password(password) and user.is_active:
        return user
    return None