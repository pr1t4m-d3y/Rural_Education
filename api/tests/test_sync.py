import unittest

seen_idempotency_keys = set()
processed_records = []

def process_sync_payload(idempotency_key: str, event_type: str, local_id: str, data: dict) -> dict:
    if idempotency_key in seen_idempotency_keys:
        return {"status": "duplicate_ignored", "local_id": local_id}
    
    seen_idempotency_keys.add(idempotency_key)
    processed_records.append({"event": event_type, "id": local_id, "data": data})
    return {"status": "success", "local_id": local_id}


class TestSync(unittest.TestCase):
    def setUp(self):
        seen_idempotency_keys.clear()
        processed_records.clear()

    def test_first_sync_succeeds(self):
        res = process_sync_payload(
            idempotency_key="sync_op_001_1",
            event_type="quiz_attempts",
            local_id="att_01",
            data={"is_correct": True, "concept_id": "quad_factorisation"}
        )
        self.assertEqual(res["status"], "success")
        self.assertEqual(len(processed_records), 1)

    def test_duplicate_sync_is_idempotent(self):
        res1 = process_sync_payload(
            idempotency_key="sync_op_001_1",
            event_type="quiz_attempts",
            local_id="att_01",
            data={"is_correct": True, "concept_id": "quad_factorisation"}
        )
        self.assertEqual(res1["status"], "success")
        
        # Duplicate push with same idempotency key
        res2 = process_sync_payload(
            idempotency_key="sync_op_001_1",
            event_type="quiz_attempts",
            local_id="att_01",
            data={"is_correct": True, "concept_id": "quad_factorisation"}
        )
        self.assertEqual(res2["status"], "duplicate_ignored")
        self.assertEqual(len(processed_records), 1)


if __name__ == "__main__":
    unittest.main()
