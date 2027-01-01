/**
 * @file notes.ts
 * @description Study notes for a demo school. Adds them only when the school has none, so it is
 * safe to run again on a school that is already there.
 */
import type { Prisma } from '@prisma/client';
import { addDays, at } from './dates.js';

interface DemoNote {
  title: string;
  content: string;
  link?: [url: string, name: string];
  /** How many days ago it was shared. */
  ago: number;
}

const NCERT: [string, string] = ['https://ncert.nic.in/textbook.php', 'NCERT textbooks'];

const NOTES: Record<string, DemoNote[]> = {
  MATH101: [
    {
      title: 'Five steps for word problems',
      content:
        '1. Read the question twice and underline the numbers.\n2. Choose a letter for what you have to find.\n3. Write the equation.\n4. Solve it one step at a time.\n5. Put the answer back into the question and check.',
      ago: 2,
    },
    {
      title: 'Percentages you should know by heart',
      content: '50% is a half, 25% a quarter, 20% a fifth, 12.5% an eighth.\nTo find 15%, take 10% and add half of it again.',
      ago: 11,
    },
    {
      title: 'Area and perimeter on one page',
      content:
        'Rectangle: area = length × width, perimeter = 2 × (length + width).\nTriangle: area = half × base × height.\nCircle: area = πr², distance around = 2πr.\nAlways write the unit: cm for length, cm² for area.',
      link: NCERT,
      ago: 24,
    },
  ],
  SCI101: [
    {
      title: 'How to write a lab report',
      content: 'Aim: what you wanted to find out.\nMethod: what you did, in order.\nReadings: a table with units.\nGraph: label both axes.\nConclusion: answer the aim in two sentences.',
      ago: 3,
    },
    {
      title: 'States of matter',
      content: 'Solid: particles are close and only shake.\nLiquid: particles are close and slide past each other.\nGas: particles are far apart and move freely.\nHeating gives particles more energy, which is why ice melts and water boils.',
      link: NCERT,
      ago: 16,
    },
  ],
  ENG101: [
    {
      title: 'Shape of a formal letter',
      content: 'Your address, the date, then the address of the person you write to.\nSubject line.\nGreeting: Dear Sir or Madam.\nThree short paragraphs: why you write, the details, what you ask for.\nEnd with: Yours faithfully.',
      ago: 4,
    },
    {
      title: 'Active and passive voice',
      content: 'Active: The gardener waters the plants.\nPassive: The plants are watered by the gardener.\nUse the active voice unless you do not know, or do not need to say, who did it.',
      ago: 19,
    },
  ],
  SST101: [
    {
      title: 'Soils of India',
      content: 'Alluvial: northern plains, good for wheat and rice.\nBlack: Deccan plateau, good for cotton.\nRed: southern and eastern plateau, good for millets.\nLaterite: areas of heavy rain, good for tea and cashew.\nDesert: Rajasthan, needs watering.',
      link: NCERT,
      ago: 5,
    },
    { title: 'Map work checklist', content: 'Use a sharp pencil.\nWrite names in capital letters, side to side.\nAdd a key for every sign you use.\nMark north.', ago: 21 },
  ],
  HIN101: [
    { title: 'निबंध कैसे लिखें', content: 'भूमिका: विषय का परिचय दो या तीन वाक्यों में।\nमुख्य भाग: तीन अनुच्छेद, हर अनुच्छेद में एक बात।\nउपसंहार: अपना विचार और सीख।', ago: 6 },
    { title: 'संज्ञा के भेद', content: 'व्यक्तिवाचक: राम, दिल्ली, गंगा।\nजातिवाचक: लड़का, शहर, नदी।\nभाववाचक: मिठास, बचपन, खुशी।', ago: 18 },
  ],
  CS101: [
    {
      title: 'Loops in Python',
      content: 'Use for when you know how many times:\nfor i in range(5):\n    print(i)\n\nUse while when you wait for something to change:\nwhile marks < 40:\n    marks = marks + 1',
      link: ['https://docs.python.org/3/tutorial/controlflow.html', 'Python tutorial: control flow'],
      ago: 1,
    },
    { title: 'Finding mistakes in your code', content: 'Read the last line of the error first.\nGo to the line number it names.\nCheck brackets, colons and spaces.\nPrint the value you are unsure about.', ago: 13 },
  ],
};

export const addNotes = async (db: Prisma.TransactionClient, schoolId: string, today: Date) => {
  if (await db.studyNote.count({ where: { schoolId } })) return 0;
  const taught = await db.classSubject.findMany({
    where: { schoolId, teacherId: { not: null } },
    select: { classId: true, subjectId: true, teacherId: true, subject: { select: { code: true } } },
  });
  const { count } = await db.studyNote.createMany({
    data: taught.flatMap(({ classId, subjectId, teacherId, subject }) =>
      (NOTES[subject.code] ?? []).map(({ title, content, link, ago }) => ({
        schoolId, classId, subjectId, teacherId: teacherId!, title, content,
        attachmentUrl: link?.[0], attachmentName: link?.[1], createdAt: at(addDays(today, -ago), '15:30'),
      })),
    ),
  });
  return count;
};
