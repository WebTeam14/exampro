from app import create_app
from extensions import db
from database.models import User, Subject, Institution

def seed_data():
    app = create_app()
    with app.app_context():
        # Create a default institution
        if not Institution.query.first():
            inst = Institution(name="Demo College", code="DEMO001")
            db.session.add(inst)
            db.session.commit()
            print("✓ Institution created")

        # Create Super Admin
        if not User.query.filter_by(email="admin@exampro.com").first():
            admin = User(
                email="admin@exampro.com",
                full_name="Super Admin",
                role="super_admin"
            )
            admin.set_password("Admin@123")
            db.session.add(admin)
            db.session.commit()
            print("✓ Super Admin created → email: admin@exampro.com  password: Admin@123")

        # Create a few subjects
        subjects = ["Mathematics", "Physics", "Chemistry", "Computer Science", "English"]
        for name in subjects:
            if not Subject.query.filter_by(name=name).first():
                db.session.add(Subject(name=name))
        db.session.commit()
        print("✓ Subjects created")

        print("\nSeed completed successfully!")

if __name__ == "__main__":
    seed_data()