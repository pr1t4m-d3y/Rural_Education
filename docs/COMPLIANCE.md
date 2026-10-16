# Problem statement → what Vazhi does

| Requirement | Where it is | Status |
|---|---|---|
| Voice or text conversation in the local language builds a profile | Discover: tap talk with voice answers, free voice conversation (`converse.ts`, hub `/v1/ai/converse`) | Built. Speech needs the hub; typing works offline |
| AI suggests careers incl. non-STEM and vocational | `engine.ts` ranking with diversity slots, 30 careers | Built, tested |
| Personal pathway, relevant exams, widen options | Career page: money timeline, 31 routes, 14 exams, "None of these", nearby paths | Built |
| Scholarships, schemes, apprenticeships, mentors, employers | Opportunities: Schemes, Exams, Work and training, Mentors | Built. Records need human verification |
| Mentor, corporate, NGO onboarding; listings; scheme finder; a way to apply | Portal + `/v1/partners/*`, `/v1/listings`, in-app "I'm interested", teacher-assisted apply | Built with demo partners |
| Teachers spot talent and recommend | Class heatmap, flags with reasons, recommendations that students accept or decline | Built |
| Teachers build and run modules: free, pay per module, subscription | Builder, pricing, sponsor seats, earnings (`Classes.tsx`, `/v1/payments`) | Built (test mode) |
| Local language voice input and output, simple UI for low literacy | Speaker on every item, icons, big targets, 8 languages out, speech in via hub | Built. 200% font size not verified |
| Low-end Android, offline, sync when connected | Local store, outbox with stable op ids, retry, consent gate, offline BM25 Q&A | Built. Not benchmarked on a 3 GB phone by the author |
| Facilitator mode: one teacher, many students | Class code, roster, group session mode on one phone | Built |
| AI grounded in real data | Hub retrieval, open model, citations, refusal, offline fallback | Built. Data is draft until verified |
| Open source and extensible | Apache-2.0, content as data, 3 one-page guides | Built |
| Multilingual, voice-enabled | 8 languages, device TTS, Whisper STT | Built |
| APIs and interoperability | OpenAPI 3 at `/docs`, OAuth client credentials, schema.org JSON-LD, Open Badges 2.0, webhook events | Built |
| Data references (DIKSHA, SWAYAM, Skill India, NAPS, NSP, AISHE, Bhashini) | Linked in records. Bhashini and Sarvam can sit behind the same voice interface. AISHE not used | Partial |
