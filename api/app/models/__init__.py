from app.models.user import User
from app.models.profile import StudentProfile, ProfileSignal, Consent
from app.models.learning import Attempt, Mastery, TryItSignal, ChecklistItem, OutboxOp
from app.models.community import (
    Class, ClassMember, Module, ModuleLesson, Enrolment, Doubt,
    Recommendation, DoorCard, Payment, PartnerListing, AuditLog, ModerationReport
)

all_models = [
    User, StudentProfile, ProfileSignal, Consent,
    Attempt, Mastery, TryItSignal, ChecklistItem, OutboxOp,
    Class, ClassMember, Module, ModuleLesson, Enrolment, Doubt,
    Recommendation, DoorCard, Payment, PartnerListing, AuditLog, ModerationReport,
]
