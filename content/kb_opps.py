import json
opps = json.load(open('opportunities/opportunities.json'))
exams = json.load(open('opportunities/exams.json'))
ALLF = None
opps = [o for o in opps if o['id'] != 'opp_005']  # unverifiable, not rural-targeted
for o in opps:
    o.setdefault('summary', None); o['confidence']='draft'; o['last_verified_at']=None; o['verified_by']='needs human verification'; o['deadline_note']='Typical window. Confirm the date on the official portal.'
# existing summaries/benefits
S = {"opp_001":("₹12,000 a year for Classes 9 to 12","Pass the NMMS exam in Class 8, then apply on the National Scholarship Portal."),
     "opp_002":("Yearly support for SC/ST students in Class 11 and above","Apply on the National Scholarship Portal each year."),
     "opp_003":("Paid on-the-job training with a monthly stipend","Register on the apprenticeship portal and apply to listed employers."),
     "opp_004":("Free short skill courses and certificates","Find a training centre and enrol through the Skill India portal."),
     }
for o in opps:
    if o['id'] in S: o['benefit'], o['summary'] = S[o['id']]
    o['families']=[]
def A(id,type,title,benefit,summary,rules,docs,apply,source,fam=None,applies=None,states=None):
    opps.append(dict(id=id,type=type,title={"en":title},benefit=benefit,summary=summary,eligibility_rules=rules,documents=docs,apply_url=apply,source_url=source,deadline=None,valid_from=None,valid_to=None,state_scope=states or [],min_age=rules.get('min_age'),last_verified_at=None,verified_by="needs human verification",content_version="1.1",licence="public_government",confidence="draft",families=fam or [],applies_when=applies))
NSP="https://scholarships.gov.in"
A("opp_ntse","scholarship","NTSE National Talent Search Scholarship","Monthly scholarship for talented students, from Class 11 to PhD","Take the state-level stage in Class 10, then the national stage.",{"min_class":10,"max_class":10},["marksheet","school_certificate","aadhaar"],"https://ncert.nic.in/national-talent-examination.php","https://ncert.nic.in",["*"])
A("opp_prematric_sc","scholarship","Pre-Matric Scholarship for SC Students","Yearly support for Classes 9 and 10",
  "Apply on the National Scholarship Portal.",{"min_class":9,"max_class":10,"max_income_inr":250000,"categories":["SC"]},["caste_certificate","income_certificate","marksheet","bank_passbook","aadhaar"],NSP,"https://socialjustice.gov.in",["*"])
A("opp_yasasvi","scholarship","PM YASASVI Scholarship (OBC / EBC / DNT)","Yearly scholarship for Classes 9 to 12",
  "Apply on the National Scholarship Portal.",{"min_class":9,"max_class":12,"max_income_inr":250000,"categories":["OBC"]},["caste_certificate","income_certificate","marksheet","bank_passbook","aadhaar"],NSP,"https://yet.nta.ac.in",["*"])
A("opp_pudhumai","scholarship","Pudhumai Penn (Tamil Nadu)","₹1,000 a month for girls who studied in government schools and join college, diploma or ITI",
  "Apply through your college when you join higher education.",{"gender_required":"female"},["school_certificate","bank_passbook","aadhaar"],"https://pudhumaipenn.tn.gov.in","https://www.tn.gov.in",["*"],"Applies when you join college, a diploma or an ITI",["TN"])
A("opp_csss","scholarship","Central Sector Scholarship (top Class 12 marks)","Yearly scholarship for college for top Class 12 board scorers",
  "Apply on the National Scholarship Portal after Class 12.",{"min_class":12,"max_income_inr":450000},["marksheet","income_certificate","bank_passbook","aadhaar"],NSP,"https://dhe.gov.in",["*"],"Applies after Class 12")
A("opp_inspire","scholarship","INSPIRE-SHE Scholarship (for basic sciences)","Scholarship for top Class 12 scorers who take a science degree",
  "Apply on the INSPIRE portal after Class 12.",{"min_class":12},["marksheet","bank_passbook","aadhaar"],"https://online-inspire.gov.in","https://dst.gov.in",["software_tech","healthcare_support"],"Applies after Class 12")
A("opp_pragati","scholarship","AICTE Pragati Scholarship for Girls","Support for girls in technical diploma and degree courses",
  "Apply on the National Scholarship Portal after joining an AICTE-approved college.",{"gender_required":"female","min_class":12,"max_income_inr":800000},["marksheet","income_certificate","bank_passbook","aadhaar"],NSP,"https://www.aicte-india.org",["civil_supervisor","software_tech","ev_technician"],"Applies when you join a technical college")
A("opp_vidyalakshmi","scheme","Vidya Lakshmi Education Loan Portal","Education loan applications to many banks in one place",
  "Choose a course, apply to banks, and track the application.",{"min_class":12},["marksheet","income_certificate","aadhaar"],"https://www.vidyalakshmi.co.in","https://www.vidyalakshmi.co.in",["nursing","software_tech","civil_supervisor","pharmacy"],"Applies when you join college")
A("opp_vishwakarma","scheme","PM Vishwakarma (for artisans)","Training with daily stipend, toolkit support and low-interest loans for traditional trades",
  "Register at a Common Service Centre or on the portal. Age 18 or above.",{"min_age":18},["aadhaar","bank_passbook"],"https://pmvishwakarma.gov.in","https://pmvishwakarma.gov.in",["artisan","tailoring_design"])
A("opp_mudra","scheme","Mudra Loan (small business loan)","Loans for small businesses with no collateral for the smallest category",
  "Apply at any bank, microfinance institution or on the Mudra portal.",{"min_age":18},["aadhaar","bank_passbook"],"https://www.mudra.org.in","https://www.mudra.org.in",["retail_business","tailoring_design","dairy_entrepreneur","beautician_wellness","ecommerce_seller","accounts_assistant","cook_hospitality","bank_mitra"])
A("opp_pmegp","scheme","PMEGP (loan with subsidy for new enterprises)","Bank loan with a government subsidy to start a small business",
  "Apply on the KVIC PMEGP portal. Age 18 or above.",{"min_age":18},["aadhaar","bank_passbook"],"https://www.kviconline.gov.in/pmegpeportal","https://www.kviconline.gov.in",["retail_business","dairy_entrepreneur","artisan","tailoring_design","agri_tech"])
A("opp_pmkvy","scheme","PMKVY 4.0 Short-term Skill Training","Free short courses with a certificate in many trades",
  "Find a training centre on the Skill India portal and enrol. Ages 15 to 45.",{"min_age":15,"max_age":45},["aadhaar","bank_passbook"],"https://www.skillindiadigital.gov.in","https://www.skillindiadigital.gov.in",["solar_technician","mobile_repair","cook_hospitality","data_support","accounts_assistant","healthcare_support","beautician_wellness","tailoring_design"])
A("opp_ddugky","scheme","DDU-GKY (rural youth skilling with placement)","Free training and placement support for rural youth",
  "Find a training centre near you and register. Ages 15 to 35.",{"min_age":15,"max_age":35},["aadhaar","bank_passbook","income_certificate"],"https://ddugky.gov.in","https://ddugky.gov.in",["data_support","cook_hospitality","healthcare_support","solar_technician"])
A("opp_jss","scheme","Jan Shikshan Sansthan (local vocational courses)","Low-cost local skill courses, especially for those with less formal schooling",
  "Visit your district Jan Shikshan Sansthan.",{"min_age":15},["aadhaar"],"https://www.education.gov.in","https://www.education.gov.in",["tailoring_design","beautician_wellness","artisan","cook_hospitality"])
A("opp_nm","scheme","Naan Mudhalvan (Tamil Nadu skilling)","Free skill courses with certificates, linked to jobs",
  "Register with your school or college or on the portal.",{},["aadhaar"],"https://www.naanmudhalvan.tn.gov.in","https://www.naanmudhalvan.tn.gov.in",["*"],None,["TN"])
A("opp_tn75","scheme","7.5% reservation for government school students (Tamil Nadu)","Reserved seats in medical, engineering and other professional courses",
  "Apply when you join a professional course, with your study certificate.",{},["school_certificate","marksheet"],"https://www.tn.gov.in","https://www.tn.gov.in",["nursing","pharmacy","lab_technician","civil_supervisor","software_tech"],"Applies when you apply to professional courses",["TN"])
A("opp_ncs","scheme","National Career Service portal","Free job and internship listings, and career counselling",
  "Create a profile and search by district.",{"min_age":14},["aadhaar"],"https://www.ncs.gov.in","https://www.ncs.gov.in",["*"])
A("opp_pmgdisha","scheme","PMGDISHA (free digital literacy)","Free basic digital skills for rural families",
  "Find a training centre at your Common Service Centre.",{"min_age":14,"max_age":60},["aadhaar"],"https://www.pmgdisha.in","https://www.pmgdisha.in",["data_support","ecommerce_seller","bank_mitra"])
A("opp_kvk","scheme","Krishi Vigyan Kendra (free farm courses)","Free short courses in farming, dairy and farm business",
  "Visit your district KVK.",{},[],"https://kvk.icar.gov.in","https://kvk.icar.gov.in",["agri_tech","dairy_entrepreneur","drone_pilot"])
A("opp_swayam","scheme","SWAYAM (free online courses)","Free online courses from Class 9 to postgraduate level, with optional certificates",
  "Create an account and enrol.",{"min_class":9},[],"https://swayam.gov.in","https://swayam.gov.in",["*"])
A("opp_rseti","scheme","RSETI (free self-employment training)","Free residential training for rural youth who want to start a business",
  "Apply at your district RSETI. Ages 18 to 45.",{"min_age":18,"max_age":45},["aadhaar","bank_passbook"],"https://nird.org.in","https://nird.org.in",["retail_business","tailoring_design","beautician_wellness","dairy_entrepreneur","mobile_repair","bank_mitra"])
A("opp_naps","apprenticeship","NAPS Apprenticeship (any trade)","Paid apprenticeship. The government helps pay part of the stipend",
  "Register on the apprenticeship portal and apply to listed employers.",{"min_age":14},["aadhaar","bank_passbook","marksheet"],"https://www.apprenticeshipindia.gov.in","https://www.apprenticeshipindia.gov.in",["electrician_technician","auto_mechanic","welder","ev_technician","cook_hospitality","civil_supervisor"])
A("opp_nats","apprenticeship","NATS Apprenticeship (diploma and degree)","Paid apprenticeship for diploma and graduate students",
  "Register on the NATS portal.",{"min_class":12,"min_age":18},["aadhaar","marksheet","bank_passbook"],"https://nats.education.gov.in","https://nats.education.gov.in",["civil_supervisor","software_tech","nursing"])
A("opp_agniveer","scheme","Agniveer Recruitment (Armed Forces)","Four-year paid service with training",
  "Read the yearly notice, register and take the exam and fitness tests.",{"min_class":10,"min_age":17,"max_age":21},["aadhaar","marksheet","school_certificate"],"https://joinindianarmy.nic.in","https://joinindianarmy.nic.in",["defence_police"])
A("opp_iti_adm","scheme","ITI Admissions (Tamil Nadu)","Low-cost trade training after Class 8 or 10",
  "Apply on the state ITI admission portal when admissions open each year.",{"min_class":8},["marksheet","school_certificate","aadhaar"],"https://skilltraining.tn.gov.in","https://skilltraining.tn.gov.in",["electrician_technician","auto_mechanic","welder","ev_technician","cook_hospitality"],None,["TN"])
A("opp_poly_adm","scheme","Polytechnic Admissions (Tamil Nadu)","3-year diploma after Class 10, low fees",
  "Apply on the state polytechnic admission portal.",{"min_class":10},["marksheet","school_certificate","aadhaar"],"https://www.tngptc.in","https://www.tngptc.in",["civil_supervisor","agri_tech","electrician_technician"],None,["TN"])
for x in exams:
    x['verified']=False
    if x['id']=='exam_poly_01': x['scholarship_amount']='Low-fee 3-year diploma after Class 10. Ask the college about fee waivers.'
    if x['id']=='exam_iti_01': x['scholarship_amount']='Low-cost trade training. Stipends and kits vary by scheme. Check the official site.'
json.dump(opps, open('kb/opportunities.json','w'), ensure_ascii=False, indent=1)

def E(id,name,body,cls,crit,amt,url,month):
    exams.append(dict(id=id,name=name,conducting_body=body,target_class=cls,eligible_criteria=crit,scholarship_amount=amt,official_url=url,exam_month=month,verified=False))
E("exam_ntse","NTSE (National Talent Search Examination)","NCERT",10,{"min_class":10,"max_class":10},"Scholarship for Class 11 to PhD for selected students","https://ncert.nic.in/national-talent-examination.php","November (Stage 1)")
E("exam_tnpsc4","TNPSC Group 4","Tamil Nadu Public Service Commission",10,{"min_class":10},"Government jobs, pay as per state scale","https://www.tnpsc.gov.in","Varies. Check the yearly notice")
E("exam_sscmts","SSC MTS","Staff Selection Commission",10,{"min_class":10},"Central government jobs","https://ssc.gov.in","Varies. Check the yearly notice")
E("exam_rrbd","Railway Group D","Railway Recruitment Boards",10,{"min_class":10},"Railway jobs (Class 10 or ITI)","https://indianrailways.gov.in","Varies. Check the yearly notice")
E("exam_sscchsl","SSC CHSL","Staff Selection Commission",12,{"min_class":12},"Central government clerk and assistant jobs","https://ssc.gov.in","Varies. Check the yearly notice")
E("exam_neet","NEET UG","National Testing Agency",12,{"min_class":12},"Entry to MBBS, BDS and other medical courses","https://neet.nta.nic.in","May")
E("exam_jee","JEE Main","National Testing Agency",12,{"min_class":12},"Entry to NITs, IIITs and other engineering colleges","https://jeemain.nta.nic.in","January and April")
E("exam_cuet","CUET UG","National Testing Agency",12,{"min_class":12},"Entry to central and many state universities","https://cuet.nta.nic.in","May to June")
E("exam_nda","NDA (National Defence Academy)","UPSC",12,{"min_class":12},"Officer training for Army, Navy, Air Force","https://upsc.gov.in","April and September")
E("exam_tet","TET (Teacher Eligibility Test)","State TRB / CBSE",12,{"min_class":12},"Needed for government school teacher posts","https://ctet.nic.in","Varies. Check the yearly notice")
json.dump(exams, open('kb/exams.json','w'), ensure_ascii=False, indent=1)

# Demo partner ecosystem (clearly labelled placeholders, PRD section 12.3: real or consented placeholders)
partners=[
 dict(id="org_gst",name="Gramin Skills Trust (demo NGO)",kind="ngo",district="Madurai",verified=True,demo=True),
 dict(id="org_bwe",name="BrightWire Electricals (demo employer)",kind="employer",district="Madurai",verified=True,demo=True),
 dict(id="org_sds",name="Sevai Digital Services (demo CSC network)",kind="employer",district="Salem",verified=True,demo=True),
 dict(id="org_thf",name="Thendral Foundation (demo CSR sponsor)",kind="sponsor",district="Chennai",verified=True,demo=True)]
def Li(id,org,title,typ,district,min_age,edu,stipend,apply,desc,fam,deadline=None,max_age=None):
    return dict(id=id,org_id=org,title=title,type=typ,district=district,min_age=min_age,max_age=max_age,education=edu,stipend=stipend,deadline=deadline,apply_method=apply,description=desc,families=fam,status="approved",demo=True,source="Demo listing")
listings=[
 Li("lst_01","org_bwe","Electrical helper apprentice","apprenticeship","Madurai",18,"ITI Electrician or Class 10",8000,"in-app","Work with senior electricians on house and shop wiring. Paid monthly.",["electrician_technician","ev_technician"]),
 Li("lst_02","org_bwe","Solar installer trainee","apprenticeship","Madurai",18,"Class 10",7000,"in-app","Learn rooftop solar installation on real sites. Safety gear provided.",["solar_technician"]),
 Li("lst_03","org_sds","Village digital entrepreneur training","training","Salem",18,"Class 10",0,"link","Free 3 week course to run a service counter. Includes banking and certificate services.",["bank_mitra","data_support"]),
 Li("lst_04","org_gst","Tailoring micro-enterprise bootcamp","training","Madurai",15,"Class 8",0,"teacher","2 weeks of cutting, stitching and pricing. Bring a friend from your class.",["tailoring_design","artisan"]),
 Li("lst_05","org_gst","Farm technology exposure visit","exposure_visit","Madurai",13,"Class 9 and above",0,"teacher","One-day visit to a farm using drip irrigation and drones. Students go with their teacher.",["agri_tech","drone_pilot","dairy_entrepreneur"]),
 Li("lst_06","org_gst","Career mentoring circle (group)","mentoring","Online",13,"Class 9 and above",0,"teacher","Monthly group Q&A with working professionals. Your teacher is always present.",["*"]),
 Li("lst_07","org_thf","NMMS scholarship exam coaching","coaching","Chennai",12,"Class 8",0,"teacher","Free weekend coaching for NMMS, sponsored by a CSR partner.",["*"]),
 Li("lst_08","org_sds","Data entry internship","internship","Salem",18,"Class 12",6000,"link","3-month paid internship in a service centre office.",["data_support","accounts_assistant"]),
 Li("lst_09","org_gst","Dairy training week","training","Madurai",16,"Class 8",0,"teacher","A week of hands-on dairy and animal care, with a local farm.",["dairy_entrepreneur","agri_tech"]),
]
mentors=[
 dict(id="men_01",name="Selvi M. (demo)",field="Electrical contractor",languages=["Tamil","English"],bio="ITI Electrician who now runs a 6-person wiring business.",availability="Saturday 4-5 pm, group session",families=["electrician_technician","solar_technician","ev_technician"],demo=True),
 dict(id="men_02",name="Priya R. (demo)",field="Staff nurse",languages=["Tamil","English"],bio="First-generation nurse from a farming family.",availability="Sunday 11 am, group session",families=["healthcare_support","nursing","pharmacy","lab_technician"],demo=True),
 dict(id="men_03",name="Karthik S. (demo)",field="Software developer",languages=["English","Tamil"],bio="Learned coding with free online courses after a government school.",availability="Second Saturday, group session",families=["software_tech","data_support","graphic_designer"],demo=True),
 dict(id="men_04",name="Arul K. (demo)",field="Dairy and farm entrepreneur",languages=["Tamil"],bio="Started with 2 cows, now supplies milk to 3 villages.",availability="Weekday evening, group session",families=["agri_tech","dairy_entrepreneur","drone_pilot"],demo=True),
 dict(id="men_05",name="Fathima B. (demo)",field="Boutique owner",languages=["Tamil","English"],bio="Learned tailoring in a Skill India course and now employs 4 women.",availability="Saturday morning, group session",families=["tailoring_design","artisan","beautician_wellness"],demo=True),
 dict(id="men_06",name="Ramesh T. (demo)",field="Government clerk (TNPSC)",languages=["Tamil","English"],bio="Cleared Group 4 after Class 10 and studied further while working.",availability="First Sunday, group session",families=["civil_services","defence_police","accounts_assistant"],demo=True),
]
json.dump(partners, open('kb/partners.json','w'), ensure_ascii=False, indent=1)
json.dump(listings, open('kb/listings.json','w'), ensure_ascii=False, indent=1)
json.dump(mentors, open('kb/mentors.json','w'), ensure_ascii=False, indent=1)
print(len(opps),'opps',len(exams),'exams',len(listings),'listings',len(mentors),'mentors')
