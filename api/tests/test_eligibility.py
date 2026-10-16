import unittest

def evaluate_eligibility(student_profile: dict, rules: dict) -> dict:
    reasons = []
    missing_fields = []
    
    # Class level
    if "min_class" in rules:
        cl = student_profile.get("class_level")
        if cl is None:
            missing_fields.append("class_level")
        elif cl < rules["min_class"] or ("max_class" in rules and cl > rules["max_class"]):
            return {"status": "ineligible", "reasons": [f"Class {cl} outside required range {rules['min_class']}-{rules.get('max_class')}"], "missing": []}
        else:
            reasons.append("Class requirement met")

    # Annual Income
    if "max_annual_income" in rules:
        inc = student_profile.get("annual_income")
        if inc is None:
            missing_fields.append("annual_income")
        elif inc > rules["max_annual_income"]:
            return {"status": "ineligible", "reasons": [f"Income ₹{inc} exceeds limit ₹{rules['max_annual_income']}"], "missing": []}
        else:
            reasons.append(f"Income within ₹{rules['max_annual_income']} cap")

    # Gender
    if "gender" in rules and rules["gender"] != "any":
        g = student_profile.get("gender")
        if not g:
            missing_fields.append("gender")
        elif g.lower() != rules["gender"].lower():
            return {"status": "ineligible", "reasons": [f"Gender {g} not eligible (requires {rules['gender']})"], "missing": []}
        else:
            reasons.append("Gender eligibility met")

    if missing_fields:
        return {"status": "need_more_info", "reasons": [f"Missing required fields: {', '.join(missing_fields)}"], "missing": missing_fields}

    return {"status": "eligible", "reasons": reasons, "missing": []}


class TestEligibility(unittest.TestCase):
    def test_eligible_student(self):
        student = {"class_level": 8, "annual_income": 120000, "gender": "female"}
        rules = {"min_class": 8, "max_class": 8, "max_annual_income": 350000, "gender": "female"}
        res = evaluate_eligibility(student, rules)
        self.assertEqual(res["status"], "eligible")

    def test_ineligible_high_income(self):
        student = {"class_level": 8, "annual_income": 450000, "gender": "female"}
        rules = {"min_class": 8, "max_class": 8, "max_annual_income": 350000}
        res = evaluate_eligibility(student, rules)
        self.assertEqual(res["status"], "ineligible")
        self.assertIn("exceeds limit", res["reasons"][0])

    def test_ineligible_wrong_class(self):
        student = {"class_level": 10, "annual_income": 100000}
        rules = {"min_class": 8, "max_class": 8}
        res = evaluate_eligibility(student, rules)
        self.assertEqual(res["status"], "ineligible")

    def test_need_more_info_when_income_missing(self):
        student = {"class_level": 8, "gender": "female"}
        rules = {"min_class": 8, "max_class": 8, "max_annual_income": 350000}
        res = evaluate_eligibility(student, rules)
        self.assertEqual(res["status"], "need_more_info")
        self.assertIn("annual_income", res["missing"])


if __name__ == "__main__":
    unittest.main()
