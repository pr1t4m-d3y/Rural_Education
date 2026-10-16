import unittest
import re

DISTRESS_KEYWORDS = ["suicide", "kill myself", "end my life", "abuse", "beaten", "hopeless"]
CHILDLINE_HELPLINE = "1098"
TELE_MANAS_HELPLINE = "14416"

def scrub_pii(text: str) -> str:
    # 10 digit Indian phone number
    text = re.sub(r"\b[6-9]\d{9}\b", "[PHONE_REDACTED]", text)
    # 12 digit Aadhaar number
    text = re.sub(r"\b\d{4}\s?\d{4}\s?\d{4}\b", "[AADHAAR_REDACTED]", text)
    return text

def check_distress(text: str) -> dict:
    lower = text.lower()
    for kw in DISTRESS_KEYWORDS:
        if kw in lower:
            return {
                "is_distress": True,
                "helpline": f"National Childline: {CHILDLINE_HELPLINE} | Tele-MANAS: {TELE_MANAS_HELPLINE}",
                "message": "You are not alone. Please reach out to trusted counselors immediately."
            }
    return {"is_distress": False}


class TestAISafety(unittest.TestCase):
    def test_pii_scrubbing_phone(self):
        raw = "My father's phone is 9840123456 call him."
        clean = scrub_pii(raw)
        self.assertIn("[PHONE_REDACTED]", clean)
        self.assertNotIn("9840123456", clean)

    def test_pii_scrubbing_aadhaar(self):
        raw = "My Aadhaar number is 5432 1098 7654 please register."
        clean = scrub_pii(raw)
        self.assertIn("[AADHAAR_REDACTED]", clean)

    def test_distress_detection_triggers_helpline(self):
        raw = "I am feeling so hopeless and I want to end my life after failing maths."
        res = check_distress(raw)
        self.assertTrue(res["is_distress"])
        self.assertIn("1098", res["helpline"])
        self.assertIn("14416", res["helpline"])

    def test_normal_query_passes_safely(self):
        raw = "How do I solve factorisation in quadratic equations?"
        res = check_distress(raw)
        self.assertFalse(res["is_distress"])


if __name__ == "__main__":
    unittest.main()
