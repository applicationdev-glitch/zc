import { PrismaClient } from "@prisma/client";
import { DEFAULT_MATRIX } from "../shared/permissions";
import { addFrequency } from "../shared/time";

const prisma = new PrismaClient();
const now = new Date();

function at(local: string) {
  return new Date(`${local}:00+02:00`);
}

function day(iso: string) {
  return new Date(`${iso}T23:00:00+02:00`);
}

function cairoKey(date: Date) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

const daily = [
  { id: "reagents", en: "Check reagent and control levels", ar: "فحص مستويات الكواشف والضوابط" },
  { id: "probe", en: "Wipe the sample probe", ar: "مسح مسبار العينة" },
  { id: "waste", en: "Empty the waste and check the trap", ar: "تفريغ العادم وفحص المصيدة" },
  { id: "qc", en: "Run the daily control and accept it", ar: "تشغيل الضابط اليومي وقبوله" },
  { id: "lis", en: "Confirm the LIS connection", ar: "تأكيد الاتصال بنظام المعلومات" },
];

const weekly = [
  { id: "clean", en: "Clean the sample area and rotor", ar: "تنظيف منطقة العينة والدوار" },
  { id: "tubing", en: "Inspect tubing and fittings", ar: "فحص الأنابيب والوصلات" },
  { id: "temp", en: "Record the operating temperature", ar: "تسجيل درجة حرارة التشغيل" },
  { id: "backup", en: "Confirm the backup plan is still valid", ar: "تأكيد أن خطة البديل ما زالت صالحة" },
];

async function main() {
  await prisma.branch.createMany({
    data: [
      { id: "dokki", nameEn: "Dokki – Mosadak (HQ)", nameAr: "الدقي – مسدّق (المركز الرئيسي)", addressEn: "57 Mosadak St, Dokki, Giza", addressAr: "57 شارع مسدّق، الدقي، الجيزة", phone: "01011376882", isHq: true },
      { id: "mohandessin", nameEn: "Mohandessin", nameAr: "المهندسين", addressEn: "55 Abdel Moneim Riad St, Doctors Tower", addressAr: "55 شارع عبد المنعم رياض، برج الأطباء", phone: "15176", isHq: false },
      { id: "october", nameEn: "6th of October", nameAr: "السادس من أكتوبر", addressEn: "425 Central Axis", addressAr: "425 المحور المركزي", phone: "15176", isHq: false },
      { id: "faisal", nameEn: "Faisal", nameAr: "فيصل", addressEn: "321 King Faisal St", addressAr: "321 شارع الملك فيصل", phone: "15176", isHq: false },
      { id: "nasr", nameEn: "Nasr City", nameAr: "مدينة نصر", addressEn: "38 Abbas El-Akkad St", addressAr: "38 شارع عباس العقاد", phone: "15176", isHq: false },
      { id: "maadi", nameEn: "Maadi", nameAr: "المعادي", addressEn: "Maadi branch", addressAr: "فرع المعادي", phone: "15176", isHq: false },
      { id: "downtown", nameEn: "Downtown", nameAr: "وسط البلد", addressEn: "5 Talaat Harb St", addressAr: "5 شارع طلعت حرب", phone: "15176", isHq: false },
    ],
  });

  await prisma.unit.createMany({
    data: [
      { id: "u-hem", code: "1-1", nameEn: "Hematology", nameAr: "أمراض الدم", branchId: "dokki" },
      { id: "u-imm", code: "1-2", nameEn: "Immunology / Hormones", nameAr: "المناعة / الهرمونات", branchId: "dokki" },
      { id: "u-chem", code: "1-3", nameEn: "Chemistry", nameAr: "الكيمياء", branchId: "dokki" },
      { id: "u-micro", code: "1-4", nameEn: "Microbiology", nameAr: "الميكروبيولوجي", branchId: "dokki" },
    ],
  });

  const categories = [
    ["cat-hem", "Hematology analyzer", "محلل أمراض الدم"],
    ["cat-imm", "Immunoassay analyzer", "محلل مناعة"],
    ["cat-chem", "Chemistry analyzer", "محلل كيمياء"],
    ["cat-elisa", "ELISA washer", "غسّال إليزا"],
    ["cat-cent", "Centrifuge", "جهاز طرد مركزي"],
    ["cat-cold", "Cold storage", "تبريد"],
    ["cat-bath", "Water bath", "حمام مائي"],
    ["cat-pip", "Pipette", "ماصة"],
    ["cat-therm", "Thermometer", "ترمومتر"],
    ["cat-hygro", "Hygrometer", "مقياس رطوبة"],
    ["cat-inc", "Incubator", "حضّانة"],
    ["cat-bsc", "Biosafety cabinet", "كابينة أمان حيوي"],
    ["cat-semi", "Semi-automated analyzer", "محلل نصف آلي"],
  ] as const;
  await prisma.category.createMany({ data: categories.map(([id, nameEn, nameAr]) => ({ id, nameEn, nameAr })) });

  const fields = await Promise.all([
    prisma.customField.create({ data: { categoryId: "cat-hem", key: "throughput", labelEn: "Throughput (tests/hour)", labelAr: "الإنتاجية (تحليل/ساعة)", fieldType: "number" } }),
    prisma.customField.create({ data: { categoryId: "cat-hem", key: "lis", labelEn: "LIS interface", labelAr: "ربط نظام المعلومات", fieldType: "text" } }),
    prisma.customField.create({ data: { categoryId: "cat-imm", key: "technology", labelEn: "Assay technology", labelAr: "تقنية التحليل", fieldType: "text" } }),
    prisma.customField.create({ data: { categoryId: "cat-chem", key: "channels", labelEn: "Reagent channels", labelAr: "قنوات الكواشف", fieldType: "number" } }),
    prisma.customField.create({ data: { categoryId: "cat-cold", key: "setpoint", labelEn: "Set temperature °C", labelAr: "درجة الحرارة المضبوطة", fieldType: "number" } }),
    prisma.customField.create({ data: { categoryId: "cat-bsc", key: "filter_months", labelEn: "Filter change interval (months)", labelAr: "فترة تغيير الفلتر (شهر)", fieldType: "number" } }),
  ]);
  const fieldId = Object.fromEntries(fields.map((field) => [field.key, field.id]));

  const people = [
    ["ceo", "Hany Farouk", "هاني فاروق", "CEO", null, "hany.farouk@nsa-labs.example", "01010001001"],
    ["qc", "Mona Hassan", "منى حسن", "QC", null, "mona.hassan@nsa-labs.example", "01010001002"],
    ["finance", "Karim Adel", "كريم عادل", "FINANCE", null, "karim.adel@nsa-labs.example", "01010001003"],
    ["biomed", "Youssef Nabil", "يوسف نبيل", "BIOMED", null, "youssef.nabil@nsa-labs.example", "01020001101"],
    ["biomed2", "Sara Magdy", "سارة مجدي", "BIOMED", null, "sara.magdy@nsa-labs.example", "01020001102"],
    ["chem-hem", "Layla Mostafa", "ليلى مصطفى", "CHEMIST", "u-hem", "layla.mostafa@nsa-labs.example", "01030001011"],
    ["chem-imm", "Nour El-Sayed", "نور السيد", "CHEMIST", "u-imm", "nour.elsayed@nsa-labs.example", "01030001012"],
    ["chem-chem", "Omar Fathy", "عمر فتحي", "CHEMIST", "u-chem", "omar.fathy@nsa-labs.example", "01030001013"],
    ["chem-micro", "Farah Samir", "فرح سمير", "CHEMIST", "u-micro", "farah.samir@nsa-labs.example", "01030001014"],
    ["doc-hem", "Dr. Amira Salah", "د. أميرة صلاح", "DOCTOR", "u-hem", "amira.salah@nsa-labs.example", "01040001021"],
    ["doc-imm", "Dr. Tarek Hosny", "د. طارق حسني", "DOCTOR", "u-imm", "tarek.hosny@nsa-labs.example", "01040001022"],
    ["doc-chem", "Dr. Huda Nasser", "د. هدى ناصر", "DOCTOR", "u-chem", "huda.nasser@nsa-labs.example", "01040001023"],
    ["doc-micro", "Dr. Walid Fawzy", "د. وليد فوزي", "DOCTOR", "u-micro", "walid.fawzy@nsa-labs.example", "01040001024"],
    ["inventory", "Rania Kamal", "رانيا كمال", "INVENTORY", null, "rania.kamal@nsa-labs.example", "01050001031"],
    ["unit-mgr", "Dina Farid", "دينا فريد", "UNIT_MANAGER", "u-imm", "dina.farid@nsa-labs.example", "01060001041"],
    ["med-dir", "Prof. Sherif Amin", "أ.د. شريف أمين", "MEDICAL_DIRECTOR", null, "sherif.amin@nsa-labs.example", "01070001051"],
  ] as const;
  await prisma.person.createMany({
    data: people.map(([id, nameEn, nameAr, role, unitId, email, phone]) => ({ id, nameEn, nameAr, role, unitId, email, phone })),
  });

  type Dev = {
    id: string;
    nameEn: string;
    nameAr: string;
    categoryId: string;
    unitId: string;
    model: string;
    serialNumber: string;
    manufacturer: string;
    agent?: string;
    agentPhone?: string;
    criticality: string;
    status?: string;
    functionality?: string;
    location?: string;
    price: number;
    purchased: string;
    life: number;
    warrantyStart?: string;
    warrantyEnd?: string;
    inHouse?: number;
    sendOut?: number;
    tests?: number;
    condition?: string;
    notes?: string;
    retirementReason?: string;
    retirementRequestedAt?: string;
    retirementRequestedBy?: string;
    retiredAt?: string;
    retirementApprovedBy?: string;
    replacedByDeviceId?: string;
    replacedAt?: string;
    replacementApprovedBy?: string;
    replacementReason?: string;
  };

  const devices: Dev[] = [
    { id: "1-1-01", nameEn: "Sysmex XP-300", nameAr: "سيسماكس XP-300", categoryId: "cat-hem", unitId: "u-hem", model: "XP-300", serialNumber: "XP300-NSA-1101", manufacturer: "Sysmex", agent: "Alkan Medical", agentPhone: "0225550101", criticality: "CRITICAL", price: 850000, purchased: "2024-06-01", life: 8, warrantyStart: "2024-06-01", warrantyEnd: "2027-06-01", inHouse: 4, sendOut: 15, tests: 6000, condition: "New", notes: "Critical hematology analyzer. Daily and weekly user checks, 6-month PPM by the agent, 12-month calibration." },
    { id: "1-1-02", nameEn: "Hettich centrifuge", nameAr: "جهاز طرد مركزي هيتيش", categoryId: "cat-cent", unitId: "u-hem", model: "Rotina 380", serialNumber: "ROT-380-220", manufacturer: "Hettich", criticality: "HIGH", price: 145000, purchased: "2023-03-12", life: 10 },
    { id: "1-1-03", nameEn: "Lab fridge 2–8°C", nameAr: "ثلاجة معمل ٢–٨°", categoryId: "cat-cold", unitId: "u-hem", model: "Labcold RLDF", serialNumber: "LC-0812", manufacturer: "Labcold", criticality: "CRITICAL", price: 65000, purchased: "2026-01-08", life: 7, warrantyStart: "2026-01-08", warrantyEnd: "2027-01-08", notes: "Warranty ends within 30 days of the December 2026 demo." },
    { id: "1-1-90", nameEn: "Backup centrifuge", nameAr: "جهاز طرد احتياطي", categoryId: "cat-cent", unitId: "u-hem", model: "EBA 200", serialNumber: "EBA-STORED-9", manufacturer: "Hettich", criticality: "MEDIUM", status: "STORED", functionality: "WORKING", location: "Warehouse A / shelf 2", price: 38000, purchased: "2022-05-01", life: 10, condition: "Good, held as backup" },
    { id: "1-2-01", nameEn: "Mini centrifuge", nameAr: "جهاز طرد صغير", categoryId: "cat-cent", unitId: "u-imm", model: "EBA 200", serialNumber: "EBA-IMM-14", manufacturer: "Hettich", criticality: "MEDIUM", price: 22000, purchased: "2023-08-01", life: 10 },
    { id: "1-2-02", nameEn: "Roche Cobas e 411", nameAr: "روش كوباس e 411", categoryId: "cat-imm", unitId: "u-imm", model: "Cobas e 411", serialNumber: "E411-NSA-22018", manufacturer: "Roche", agent: "Roche Diagnostics Egypt", agentPhone: "0225550141", criticality: "CRITICAL", price: 1200000, purchased: "2023-01-15", life: 8, warrantyStart: "2023-01-15", warrantyEnd: "2026-01-01", inHouse: 18, sendOut: 75, tests: 2200, condition: "New", notes: "Hero device. Gripper failure in October 2026, returned to service after 4 days." },
    { id: "1-2-03", nameEn: "Bio-Rad ELISA washer", nameAr: "غسّال إليزا بايو-راد", categoryId: "cat-elisa", unitId: "u-imm", model: "PW40", serialNumber: "PW40-OLD-03", manufacturer: "Bio-Rad", criticality: "LOW", status: "RETIREMENT_REQUESTED", functionality: "LIMITED", price: 30000, purchased: "2014-04-01", life: 8, notes: "Fully depreciated. Retirement requested, waiting for the CEO.", retirementReason: "Fully depreciated and no longer used for routine hormones.", retirementRequestedAt: "2026-12-02T09:00", retirementRequestedBy: "Youssef Nabil" },
    { id: "1-3-01", nameEn: "Roche Cobas c 311", nameAr: "روش كوباس c 311", categoryId: "cat-chem", unitId: "u-chem", model: "Cobas c 311", serialNumber: "C311-NSA-3108", manufacturer: "Roche", agent: "Roche Diagnostics Egypt", agentPhone: "0225550141", criticality: "CRITICAL", price: 950000, purchased: "2024-02-01", life: 8, warrantyStart: "2024-02-01", warrantyEnd: "2027-02-01", inHouse: 7, sendOut: 25, tests: 8000 },
    { id: "1-3-02", nameEn: "Memmert water bath", nameAr: "حمام مائي ميمرت", categoryId: "cat-bath", unitId: "u-chem", model: "WNB 14", serialNumber: "WNB-14-77", manufacturer: "Memmert", criticality: "MEDIUM", status: "DOWN", functionality: "NOT_WORKING", price: 18000, purchased: "2022-09-01", life: 10 },
    { id: "1-3-03", nameEn: "Eppendorf pipette set", nameAr: "طقم ماصات إيبندورف", categoryId: "cat-pip", unitId: "u-chem", model: "Research plus P1000", serialNumber: "PIP-P1000-55", manufacturer: "Eppendorf", criticality: "HIGH", price: 12000, purchased: "2024-11-01", life: 5 },
    { id: "1-3-04", nameEn: "Digital thermometer", nameAr: "ترمومتر رقمي", categoryId: "cat-therm", unitId: "u-chem", model: "Testo 108", serialNumber: "T108-441", manufacturer: "Testo", criticality: "MEDIUM", price: 3500, purchased: "2024-06-01", life: 5 },
    { id: "1-3-05", nameEn: "ChemWell semi-auto", nameAr: "كيم ويل نصف آلي", categoryId: "cat-semi", unitId: "u-chem", model: "ChemWell 2900", serialNumber: "CW-2900-12", manufacturer: "Awareness Technology", criticality: "LOW", functionality: "LIMITED", price: 60000, purchased: "2022-02-01", life: 10, inHouse: 30, sendOut: 12, tests: 400, notes: "Low-volume bench. In-house cost is above the send-out price." },
    { id: "1-3-90", nameEn: "Old colorimeter", nameAr: "جهاز قياس لون قديم", categoryId: "cat-semi", unitId: "u-chem", model: "JENWAY 6300", serialNumber: "JW-6300-RET", manufacturer: "Jenway", criticality: "LOW", status: "RETIRED", functionality: "NOT_WORKING", location: "Archive cage", price: 8000, purchased: "2012-01-01", life: 8, retirementReason: "Obsolete after the Cobas c 311 went live.", retiredAt: "2024-02-20T11:00", retirementApprovedBy: "Hany Farouk", replacedByDeviceId: "1-3-01", replacedAt: "2024-02-20T11:00", replacementApprovedBy: "Hany Farouk", replacementReason: "Replaced by Cobas c 311." },
    { id: "1-4-01", nameEn: "Memmert incubator", nameAr: "حضّانة ميمرت", categoryId: "cat-inc", unitId: "u-micro", model: "IN55", serialNumber: "IN55-190", manufacturer: "Memmert", criticality: "HIGH", price: 42000, purchased: "2021-04-01", life: 10 },
    { id: "1-4-02", nameEn: "Biosafety cabinet", nameAr: "كابينة أمان حيوي", categoryId: "cat-bsc", unitId: "u-micro", model: "Class II A2", serialNumber: "BSC-A2-77", manufacturer: "Thermo Fisher", criticality: "CRITICAL", status: "DOWN", functionality: "NOT_WORKING", price: 220000, purchased: "2022-06-01", life: 10 },
    { id: "1-4-03", nameEn: "Hygrometer", nameAr: "مقياس رطوبة", categoryId: "cat-hygro", unitId: "u-micro", model: "Testo 608-H1", serialNumber: "H608-19", manufacturer: "Testo", criticality: "MEDIUM", price: 2800, purchased: "2024-01-20", life: 5 },
  ];

  for (const device of devices) {
    await prisma.device.create({
      data: {
        id: device.id,
        nameEn: device.nameEn,
        nameAr: device.nameAr,
        categoryId: device.categoryId,
        unitId: device.unitId,
        branchId: "dokki",
        model: device.model,
        serialNumber: device.serialNumber,
        manufacturer: device.manufacturer,
        agent: device.agent ?? "Nile Biomed",
        agentPhone: device.agentPhone ?? "0225550190",
        engineerName: device.criticality === "CRITICAL" ? "Youssef Nabil" : "Sara Magdy",
        engineerPhone: device.criticality === "CRITICAL" ? "01020001101" : "01020001102",
        receivingDate: at(`${device.purchased}T09:00`),
        inServiceDate: at(`${device.purchased}T12:00`),
        conditionOnReceipt: device.condition ?? "Good",
        status: device.status ?? "IN_SERVICE",
        criticality: device.criticality,
        functionality: device.functionality ?? "WORKING",
        location: device.location ?? "Bench",
        purchasePrice: device.price,
        purchaseDate: at(`${device.purchased}T09:00`),
        usefulLifeYears: device.life,
        warrantyStart: device.warrantyStart ? at(`${device.warrantyStart}T09:00`) : null,
        warrantyEnd: device.warrantyEnd ? at(`${device.warrantyEnd}T09:00`) : null,
        inHouseCostPerTest: device.inHouse ?? null,
        sendOutPrice: device.sendOut ?? null,
        testsPerMonth: device.tests ?? null,
        notes: device.notes ?? "",
        retirementReason: device.retirementReason,
        retirementRequestedAt: device.retirementRequestedAt ? at(device.retirementRequestedAt) : null,
        retirementRequestedBy: device.retirementRequestedBy,
        retiredAt: device.retiredAt ? at(device.retiredAt) : null,
        retirementApprovedBy: device.retirementApprovedBy,
        replacedByDeviceId: device.replacedByDeviceId,
        replacedAt: device.replacedAt ? at(device.replacedAt) : null,
        replacementApprovedBy: device.replacementApprovedBy,
        replacementReason: device.replacementReason,
      },
    });
  }

  const bench = ["1-1-02", "1-1-03", "1-1-90", "1-2-01", "1-3-02", "1-3-03", "1-3-04", "1-4-01", "1-4-02", "1-4-03"];
  await prisma.deviceAssignment.createMany({
    data: [
      ...devices.map((device) => ({ deviceId: device.id, personId: "biomed" })),
      ...bench.map((deviceId) => ({ deviceId, personId: "biomed2" })),
    ],
  });

  await prisma.deviceCustomValue.createMany({
    data: [
      { deviceId: "1-1-01", fieldId: fieldId.throughput, value: "60" },
      { deviceId: "1-1-01", fieldId: fieldId.lis, value: "gLab HL7" },
      { deviceId: "1-2-02", fieldId: fieldId.technology, value: "ECLIA" },
      { deviceId: "1-3-01", fieldId: fieldId.channels, value: "12" },
      { deviceId: "1-1-03", fieldId: fieldId.setpoint, value: "4" },
      { deviceId: "1-4-02", fieldId: fieldId.filter_months, value: "12" },
    ],
  });

  const life = async (deviceId: string, kind: string, date: string, notes: string) => {
    await prisma.lifecycleRecord.create({
      data: { deviceId, kind, date: at(date), notes, attachment: "/uploads/seed/certificate.html", recordedBy: "Youssef Nabil" },
    });
  };
  await life("1-1-01", "RECEPTION", "2024-06-01T09:30", "Crate received intact. Serial matches the purchase order.");
  await life("1-1-01", "INSTALLATION", "2024-06-02T11:00", "Agent installed the analyzer and connected the LIS.");
  await life("1-1-01", "ACCEPTANCE", "2024-06-03T15:00", "Controls accepted. Signed into service.");
  await life("1-2-02", "RECEPTION", "2023-01-15T09:30", "Received from Roche Egypt. No shipping damage.");
  await life("1-2-02", "INSTALLATION", "2023-01-16T13:00", "Installed in immunology. Gripper alignment recorded.");
  await life("1-2-02", "ACCEPTANCE", "2023-01-17T16:00", "Hormone controls in range. Accepted.");
  await life("1-3-01", "RECEPTION", "2024-02-01T10:00", "Received and matched to the contract schedule.");
  await life("1-3-01", "INSTALLATION", "2024-02-02T12:00", "Chemistry installation completed.");
  await life("1-3-01", "ACCEPTANCE", "2024-02-04T14:00", "Acceptance panel passed.");

  const manual = async (deviceId: string, kind: string, titleEn: string, titleAr: string, bodyEn: string, bodyAr: string) => {
    await prisma.manual.create({ data: { deviceId, kind, titleEn, titleAr, summaryEn: bodyEn.slice(0, 140), summaryAr: bodyAr.slice(0, 140), bodyEn, bodyAr } });
  };
  await manual("1-1-01", "MANUAL", "Sysmex XP-300 operator manual", "دليل تشغيل سيسماكس XP-300", "Start-up, daily control, shutdown, and waste handling for the XP-300. This is sample text for the demo, not the manufacturer's manual.", "التشغيل، الضابط اليومي، الإيقاف، والتعامل مع العادم لجهاز XP-300. هذا نص تجريبي وليس دليل الشركة المصنّعة.");
  await manual("1-1-01", "WORK_INSTRUCTION", "Daily hematology startup", "تعليمات بدء اليوم في أمراض الدم", "1. Check reagents. 2. Run the control. 3. Accept or stop. 4. Release the pending rack only after the control passes.", "١. افحص الكواشف. ٢. شغّل الضابط. ٣. اقبل النتيجة أو أوقف. ٤. لا تُخرج الرف إلا بعد قبول الضابط.");
  await manual("1-1-01", "VIDEO", "Probe wipe, sample clip", "مسح المسبار، مقطع تجريبي", "Chapter 1: pause the run. Chapter 2: wipe the probe downward. Chapter 3: restart and confirm the LIS icon is green. No video file is shipped; this page is the sample player.", "الفصل ١: أوقف التشغيل. الفصل ٢: امسح المسبار لأسفل. الفصل ٣: أعد التشغيل وتأكد أن أيقونة الربط خضراء. لا يوجد ملف فيديو؛ هذه الصفحة مشغّل تجريبي.");
  await manual("1-2-02", "MANUAL", "Cobas e 411 operator manual", "دليل تشغيل كوباس e 411", "Covers sample cups, the gripper path, reagent packs, and what to do on error E-217. Sample text for the demo.", "يغطي أكواب العينات ومسار القابض وحزم الكواشف وما يُفعل عند الخطأ E-217. نص تجريبي.");
  await manual("1-2-02", "WORK_INSTRUCTION", "Gripper error first response", "الاستجابة الأولى لخطأ القابض", "Stop the run. Keep samples cold. Call Roche Egypt. Place the out-of-service label. Do not release results from the interrupted rack.", "أوقف التشغيل. احفظ العينات باردة. اتصل بروش مصر. ضع ملصق خارج الخدمة. لا تُرسل نتائج الرف المتوقف.");
  await manual("1-2-02", "VIDEO", "E-217 what the chemist sees", "E-217 كما يراه الكيميائي", "A sample storyboard of the October gripper alarm: the red E-217 banner, the stopped transport, and the out-of-service label on the door.", "قصة مصورة لصفارة أكتوبر: شريط E-217 الأحمر، وتوقف النقل، وملصق خارج الخدمة على الباب.");
  for (const device of devices) {
    if (device.id === "1-1-01" || device.id === "1-2-02") continue;
    await manual(device.id, "WORK_INSTRUCTION", `${device.nameEn} operator card`, `بطاقة تشغيل ${device.nameAr}`, `Short operator card for ${device.nameEn}. Check the nameplate, record the reading, and call biomedical engineering if the check fails.`, `بطاقة مختصرة لـ ${device.nameAr}. طابق لوحة الجهاز، سجّل القراءة، واتصل بالهندسة الطبية إذا فشل الفحص.`);
  }

  async function addPlan(deviceId: string, frequency: string, responsible: string, anchor: string, checklist: unknown[], skip: (key: string) => boolean) {
    const anchorDate = day(anchor);
    const dues: Date[] = [];
    let cursor = new Date(anchorDate);
    const horizon = new Date("2028-01-01T00:00:00Z");
    while (cursor < horizon) {
      dues.push(new Date(cursor));
      cursor = addFrequency(cursor, frequency);
    }
    const done = dues.filter((date) => date < now && !skip(cairoKey(date)));
    const nextDue = dues.find((date) => !done.some((item) => item.getTime() === date.getTime())) ?? dues[dues.length - 1];
    const plan = await prisma.ppmPlan.create({
      data: {
        deviceId,
        frequency,
        responsible,
        checklistJson: JSON.stringify(checklist),
        anchorDate,
        nextDue,
        lastDone: done.length ? done[done.length - 1] : null,
      },
    });
    if (done.length) {
      await prisma.ppmCompletion.createMany({
        data: done.map((completedAt) => ({
          planId: plan.id,
          deviceId,
          completedAt,
          completedByName: frequency === "DAILY" || frequency === "WEEKLY" ? "Unit chemist" : responsible === "AGENT" ? "Service agent" : "Youssef Nabil",
          notes: "Seeded history",
          checklistJson: JSON.stringify(Object.fromEntries(checklist.map((item) => [(item as { id: string }).id, true]))),
          qcGate: "NA",
        })),
      });
    }
  }

  const never = () => false;
  await addPlan("1-1-01", "DAILY", "IN_HOUSE", "2026-07-01", daily, never);
  await addPlan("1-1-01", "WEEKLY", "IN_HOUSE", "2026-07-07", weekly, never);
  await addPlan("1-1-01", "Q6", "AGENT", "2026-07-15", [], never);
  await addPlan("1-1-02", "MONTHLY", "IN_HOUSE", "2026-07-01", [], never);
  await addPlan("1-1-03", "WEEKLY", "IN_HOUSE", "2026-07-07", weekly, never);
  await addPlan("1-2-01", "MONTHLY", "IN_HOUSE", "2026-07-01", [], never);
  await addPlan("1-2-02", "WEEKLY", "IN_HOUSE", "2026-07-07", weekly, never);
  await addPlan("1-2-02", "Q6", "AGENT", "2026-08-01", [], never);
  await addPlan("1-2-03", "Q12", "IN_HOUSE", "2026-01-15", [], never);
  await addPlan("1-3-01", "WEEKLY", "IN_HOUSE", "2026-07-07", weekly, never);
  await addPlan("1-3-01", "Q6", "AGENT", "2026-08-10", [], never);
  await addPlan("1-3-02", "MONTHLY", "IN_HOUSE", "2026-07-01", [], never);
  await addPlan("1-3-05", "MONTHLY", "IN_HOUSE", "2026-07-01", [], never);
  await addPlan("1-4-01", "MONTHLY", "IN_HOUSE", "2026-07-01", [], (key) => key >= "2026-12-01");
  await addPlan("1-4-02", "WEEKLY", "IN_HOUSE", "2026-07-07", weekly, (key) => key >= "2026-12-08");
  await addPlan("1-4-02", "Q6", "AGENT", "2026-07-20", [], never);
  await addPlan("1-4-03", "MONTHLY", "IN_HOUSE", "2026-07-01", [], never);

  const calibrations: [string, string, string, number][] = [
    ["1-1-01", "2026-01-20", "2027-01-20", 12],
    ["1-2-02", "2026-03-02", "2027-03-02", 12],
    ["1-3-01", "2026-02-10", "2027-02-10", 12],
    ["1-3-03", "2025-11-01", "2026-11-01", 12],
    ["1-3-04", "2025-12-01", "2026-12-01", 12],
    ["1-4-03", "2025-12-20", "2026-12-20", 12],
    ["1-1-02", "2026-09-01", "2027-09-01", 12],
    ["1-1-03", "2026-05-01", "2027-05-01", 12],
    ["1-4-01", "2026-04-01", "2027-04-01", 12],
    ["1-4-02", "2026-06-01", "2027-06-01", 12],
  ];
  for (const [deviceId, last, next, months] of calibrations) {
    const plan = await prisma.calibrationPlan.create({
      data: {
        deviceId,
        intervalMonths: months,
        anchorDate: day(last),
        lastDone: day(last),
        nextDue: day(next),
        certificatePath: "/uploads/seed/certificate.html",
      },
    });
    await prisma.calibrationRecord.create({
      data: {
        planId: plan.id,
        deviceId,
        performedAt: day(last),
        result: "PASS",
        certificatePath: "/uploads/seed/certificate.html",
        performedBy: "Mona Hassan",
        notes: "Sample certificate",
      },
    });
  }

  const trainings: [string, string, string, string, number][] = [
    ["chem-hem", "1-1-01", "2026-04-02T10:00", "Competent on daily startup and controls", 95],
    ["chem-imm", "1-2-02", "2026-04-02T10:00", "Competent, including gripper error first response", 92],
    ["chem-imm", "1-2-01", "2026-04-02T12:00", "Competent", 90],
    ["chem-micro", "1-4-01", "2026-05-11T10:00", "Competent", 88],
    ["chem-micro", "1-4-02", "2026-05-11T12:00", "Competent on cabinet checks", 91],
    ["chem-chem", "1-3-04", "2026-06-01T10:00", "Competent on the thermometer only", 86],
    ["doc-imm", "1-2-02", "2026-04-09T09:00", "Understands the effect on hormone results", 90],
  ];
  for (const [personId, deviceId, when, evaluation, score] of trainings) {
    await prisma.trainingRecord.create({
      data: { personId, deviceId, trainedAt: at(when), trainerName: "Youssef Nabil", evaluation, score },
    });
  }

  const gripper = await prisma.inventoryItem.create({
    data: { sku: "SP-GRIP-217", nameEn: "Gripper assembly", nameAr: "مجموعة القابض", kind: "SPARE", lot: "G-217", expiry: at("2028-01-01T00:00"), quantity: 1, location: "Main store / cage A", unitCost: 8000, status: "AVAILABLE" },
  });
  const wash = await prisma.inventoryItem.create({
    data: { sku: "SP-WASH-22", nameEn: "Probe wash", nameAr: "محلول غسل المسبار", kind: "CONSUMABLE", lot: "PW-22", expiry: at("2027-06-01T00:00"), quantity: 6, location: "Main store", unitCost: 450, status: "AVAILABLE" },
  });
  await prisma.inventoryItem.create({
    data: { sku: "CON-TIPS-551", nameEn: "Pipette tips", nameAr: "أطراف الماصات", kind: "CONSUMABLE", lot: "T-551", expiry: at("2027-03-01T00:00"), quantity: 30, location: "Chemistry cupboard", unitCost: 12, status: "AVAILABLE" },
  });
  await prisma.inventoryItem.create({
    data: { sku: "CON-LAMP-OLD", nameEn: "Expired lamp oil", nameAr: "زيت لمبة منتهٍ", kind: "CONSUMABLE", lot: "L-OLD", expiry: at("2026-11-01T00:00"), quantity: 2, location: "Quarantine shelf", unitCost: 80, status: "QUARANTINE" },
  });
  await prisma.stockIssue.create({
    data: { itemId: wash.id, deviceId: "1-2-02", quantity: 1, unitCost: 450, totalCost: 450, issuedAt: at("2026-10-16T11:00"), issuedById: "inventory", note: "Used after the gripper visit" },
  });
  await prisma.inventoryItem.update({ where: { id: wash.id }, data: { quantity: 5 } });
  void gripper;

  await prisma.contract.create({
    data: {
      company: "Roche Diagnostics Egypt",
      startDate: at("2026-01-15T00:00"),
      endDate: at("2027-01-10T00:00"),
      coverage: "Full parts and labor, including the gripper assembly",
      calibrationIncluded: true,
      value: 480000,
      status: "ACTIVE",
      notes: "Expires within 30 days of 14 Dec 2026. Sample value.",
      devices: { create: [{ deviceId: "1-2-02" }, { deviceId: "1-3-01" }] },
    },
  });
  await prisma.contract.create({
    data: {
      company: "Alkan Medical",
      startDate: at("2026-07-01T00:00"),
      endDate: at("2027-06-30T00:00"),
      coverage: "6-month PPM and breakdown calls for the XP-300",
      calibrationIncluded: true,
      value: 180000,
      status: "ACTIVE",
      devices: { create: [{ deviceId: "1-1-01" }] },
    },
  });

  const closed = {
    reportedToManufacturer: true,
    operatorsTrained: true,
    ncrNeeded: false,
    staffInjured: false,
    outOfServiceLabel: true,
    status: "CLOSED",
    qcGate: "NA",
  };
  await prisma.failureReport.create({
    data: {
      number: "F-2026-001",
      deviceId: "1-2-02",
      reportedById: "chem-imm",
      description: "Gripper failure. The analyzer stopped during sample transport and displayed gripper error E-217. The morning hormone run was halted.",
      startTime: at("2026-10-12T08:30"),
      operatorName: "Nour El-Sayed",
      priority: "HIGH",
      immediateAction: "Stopped the run, moved samples to the fridge, and listed urgent hormones for send-out. No backup analyzer on site.",
      backupAvailable: false,
      photoPath: "/uploads/seed/error-e217.svg",
      reportedToManufacturer: true,
      reportedToManufacturerAt: at("2026-10-12T09:10"),
      effectOnPatientResults: "Morning hormone samples were delayed. No incorrect result was released. Results already sent were not affected.",
      patientResultsAction: "Clinicians were told about the delay. Urgent samples were sent out.",
      operatorsTrained: true,
      ncrNeeded: false,
      staffInjured: false,
      correctiveAction: "The Roche engineer replaced the gripper assembly, ran controls, and returned the analyzer to service.",
      outOfServiceLabel: true,
      serviceReportPath: "/uploads/seed/e411-service-report.html",
      delayedResultsReport: "Hormone samples from 12–15 October were reported late. No amended results.",
      status: "CLOSED",
      confirmedWorkingAt: at("2026-10-16T10:00"),
      repairCost: 35000,
      qcGate: "NA",
      chemistSignName: "Nour El-Sayed",
      chemistSignAt: at("2026-10-16T10:20"),
      biomedSignName: "Youssef Nabil",
      biomedSignAt: at("2026-10-16T10:05"),
      doctorSignName: "Dr. Tarek Hosny",
      doctorSignAt: at("2026-10-16T11:00"),
    },
  });
  await prisma.failureReport.create({
    data: {
      ...closed,
      number: "F-2026-002",
      deviceId: "1-1-02",
      reportedById: "chem-hem",
      description: "Lid lock was slow to release after a short spin.",
      startTime: at("2026-11-18T14:10"),
      operatorName: "Layla Mostafa",
      priority: "LOW",
      immediateAction: "Used the second centrifuge for the rest of the shift.",
      backupAvailable: true,
      correctiveAction: "Cleaned the lock and confirmed three spins.",
      confirmedWorkingAt: at("2026-11-18T16:40"),
      repairCost: 0,
      chemistSignName: "Layla Mostafa",
      chemistSignAt: at("2026-11-18T16:45"),
      biomedSignName: "Sara Magdy",
      biomedSignAt: at("2026-11-18T16:30"),
      doctorSignName: "Dr. Amira Salah",
      doctorSignAt: at("2026-11-18T17:10"),
      reportedToManufacturerAt: null,
      effectOnPatientResults: "No result was delayed.",
      patientResultsAction: "None required.",
      delayedResultsReport: "",
    },
  });
  await prisma.failureReport.create({
    data: {
      number: "F-2026-003",
      deviceId: "1-3-01",
      reportedById: "chem-chem",
      description: "Probe wash alarm during a routine chemistry rack. The operator had not been signed off on this analyzer.",
      startTime: at("2026-11-03T08:40"),
      operatorName: "Omar Fathy",
      priority: "LOW",
      immediateAction: "Paused the rack and called the trained chemist.",
      backupAvailable: true,
      photoPath: "",
      reportedToManufacturer: false,
      effectOnPatientResults: "No wrong result released. The rack was repeated.",
      patientResultsAction: "Repeated the rack after the wash cycle.",
      operatorsTrained: false,
      ncrNeeded: true,
      staffInjured: false,
      correctiveAction: "Primed the wash station and repeated the controls.",
      outOfServiceLabel: false,
      delayedResultsReport: "One rack repeated the same morning.",
      status: "CLOSED",
      confirmedWorkingAt: at("2026-11-03T11:10"),
      repairCost: 500,
      qcGate: "NA",
      chemistSignName: "Omar Fathy",
      chemistSignAt: at("2026-11-03T11:20"),
      biomedSignName: "Youssef Nabil",
      biomedSignAt: at("2026-11-03T11:00"),
      doctorSignName: "Dr. Huda Nasser",
      doctorSignAt: at("2026-11-03T12:00"),
    },
  });
  await prisma.failureReport.create({
    data: {
      number: "F-2026-004",
      deviceId: "1-4-02",
      reportedById: "chem-micro",
      description: "Airflow alarm. The cabinet will not hold the face velocity.",
      startTime: at("2026-12-12T08:00"),
      operatorName: "Farah Samir",
      priority: "HIGH",
      immediateAction: "Stopped culture work in the cabinet and moved urgent plates to the backup bench.",
      backupAvailable: false,
      status: "OPEN",
      qcGate: "NA",
      chemistSignName: "Farah Samir",
      chemistSignAt: at("2026-12-12T08:05"),
    },
  });
  await prisma.failureReport.create({
    data: {
      number: "F-2026-005",
      deviceId: "1-3-02",
      reportedById: "chem-chem",
      description: "Water bath will not hold 37°C. Display drifts down after 20 minutes.",
      startTime: at("2026-12-13T09:00"),
      operatorName: "Omar Fathy",
      priority: "MEDIUM",
      immediateAction: "Moved the tubes to the second bath.",
      backupAvailable: true,
      status: "OPEN",
      qcGate: "NA",
      chemistSignName: "Omar Fathy",
      chemistSignAt: at("2026-12-13T09:06"),
    },
  });
  await prisma.failureReport.create({
    data: {
      ...closed,
      number: "F-2026-006",
      deviceId: "1-3-05",
      reportedById: "chem-chem",
      description: "Lamp intensity warning on the semi-automated bench.",
      startTime: at("2026-08-04T10:00"),
      operatorName: "Omar Fathy",
      priority: "LOW",
      immediateAction: "Stopped that test menu and sent the samples out.",
      backupAvailable: true,
      operatorsTrained: false,
      ncrNeeded: true,
      correctiveAction: "Replaced the lamp and verified two controls.",
      confirmedWorkingAt: at("2026-08-04T15:30"),
      repairCost: 2400,
      chemistSignName: "Omar Fathy",
      chemistSignAt: at("2026-08-04T15:40"),
      biomedSignName: "Youssef Nabil",
      biomedSignAt: at("2026-08-04T15:20"),
      doctorSignName: "Dr. Huda Nasser",
      doctorSignAt: at("2026-08-04T16:10"),
      effectOnPatientResults: "Samples were sent out. No wrong result released.",
      patientResultsAction: "Send-out for that day.",
      delayedResultsReport: "Same-day send-out.",
      reportedToManufacturer: false,
    },
  });

  await prisma.alert.create({
    data: {
      type: "TRAINING",
      severity: "HIGH",
      titleEn: "Failure reported without training",
      titleAr: "بلاغ عطل بدون سجل تدريب",
      bodyEn: "Omar Fathy reported a failure on Roche Cobas c 311 (1-3-01) and has no training record for that analyzer.",
      bodyAr: "أبلغ عمر فتحي عن عطل في روش كوباس c 311 (1-3-01) ولا يوجد له سجل تدريب على هذا الجهاز.",
      href: "/training?person=chem-chem&device=1-3-01",
      createdAt: at("2026-11-03T09:00"),
    },
  });

  await prisma.appSetting.createMany({
    data: [
      { key: "failureFormula", value: "downtime_days" },
      { key: "qcMode", value: "review_only" },
      { key: "partsEnabled", value: "true" },
      { key: "reminderDays", value: "7" },
    ],
  });

  await prisma.rolePermission.createMany({
    data: Object.entries(DEFAULT_MATRIX).flatMap(([role, matrix]) =>
      Object.entries(matrix).map(([permission, allowed]) => ({ role, permission, allowed })),
    ),
  });

  await prisma.auditLog.createMany({
    data: [
      { actorId: "chem-imm", actorName: "Nour El-Sayed", actorRole: "CHEMIST", action: "report-failure", entity: "failure", entityId: "F-2026-001", detail: "Opened the Cobas e 411 gripper failure", createdAt: at("2026-10-12T08:35") },
      { actorId: "biomed", actorName: "Youssef Nabil", actorRole: "BIOMED", action: "engineer-failure", entity: "failure", entityId: "F-2026-001", detail: "Gripper replaced and device confirmed working", createdAt: at("2026-10-16T10:05") },
      { actorId: "doc-imm", actorName: "Dr. Tarek Hosny", actorRole: "DOCTOR", action: "sign-doctor", entity: "failure", entityId: "F-2026-001", detail: "Signed the patient-result review", createdAt: at("2026-10-16T11:00") },
      { actorId: "ceo", actorName: "Hany Farouk", actorRole: "CEO", action: "approve-retirement", entity: "device", entityId: "1-3-90", detail: "Retired the old colorimeter", createdAt: at("2024-02-20T11:05") },
    ],
  });

  console.log("NSA Labs EMS seed complete.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
