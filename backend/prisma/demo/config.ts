/**
 * @file config.ts
 * @description What the two demo schools look like: people, classes, subjects and sign-ins.
 */
import { Gender } from '@prisma/client';

export interface DemoTeacher {
  name: string;
  email: string;
  gender: Gender;
  subject: string;
  /** Class numbers this teacher takes for their subject. */
  classes: number[];
  designation: string;
  qualification: string;
}

export interface DemoSchool {
  name: string;
  code: string;
  domain: string;
  address: string;
  phone: string;
  /** Keeps invoice and receipt numbers different between the demo schools. */
  numberPrefix: string;
  admin: { name: string; email: string };
  classes: number[];
  sections: string[];
  studentsPerSection: number;
  termFee: number;
  teachers: DemoTeacher[];
  /** A fixed first student and parent, so the sign-ins in the README always work. */
  star?: {
    className: number;
    section: string;
    first: string;
    last: string;
    email: string;
    parentName: string;
    parentEmail: string;
  };
}

export const PASSWORDS = {
  superAdmin: 'SuperAdmin@Secure123!',
  admin: 'Admin@Secure123!',
  teacher: 'Teacher@Secure123!',
  student: 'Student@Secure123!',
  parent: 'Parent@123',
};

export const SUBJECTS = [
  { code: 'MATH101', name: 'Mathematics', room: null },
  { code: 'SCI101', name: 'Science', room: 'Science Lab' },
  { code: 'ENG101', name: 'English', room: null },
  { code: 'SST101', name: 'Social Science', room: null },
  { code: 'HIN101', name: 'Hindi', room: null },
  { code: 'CS101', name: 'Computer Science', room: 'Computer Lab' },
];

const { MALE, FEMALE } = Gender;

const teacher = (
  domain: string,
  name: string,
  gender: Gender,
  subject: string,
  classes: number[],
  qualification: string,
): DemoTeacher => ({
  name,
  gender,
  subject,
  classes,
  qualification,
  email: `${name.toLowerCase().replace(/ /g, '.')}@${domain}`,
  designation: `${Math.max(...classes) > 8 ? 'Senior ' : ''}${SUBJECTS.find((s) => s.code === subject)!.name} Teacher`,
});

const delhi = 'dpa.edu';
const pune = 'greenvalley.edu';

export const SCHOOLS: DemoSchool[] = [
  {
    name: 'Delhi Public Academy',
    code: 'DPA-DELHI',
    domain: delhi,
    address: 'Sector 14, Rohini, New Delhi',
    phone: '+91 11 5550 0114',
    numberPrefix: '',
    admin: { name: 'Rajesh Malhotra', email: `admin@${delhi}` },
    classes: [6, 7, 8, 9, 10],
    sections: ['A', 'B'],
    studentsPerSection: 24,
    termFee: 14500,
    star: {
      className: 10,
      section: 'A',
      first: 'Rahul',
      last: 'Sharma',
      email: `rahul.sharma@${delhi}`,
      parentName: 'Manoj Sharma',
      parentEmail: 'parent@school.com',
    },
    teachers: [
      teacher(delhi, 'Amit Sharma', MALE, 'MATH101', [9, 10], 'M.Sc. Mathematics, B.Ed.'),
      teacher(delhi, 'Kavita Nair', FEMALE, 'MATH101', [7, 8], 'M.Sc. Mathematics, B.Ed.'),
      teacher(delhi, 'Deepak Joshi', MALE, 'MATH101', [6], 'B.Sc. Mathematics, B.Ed.'),
      teacher(delhi, 'Priya Patel', FEMALE, 'SCI101', [9, 10], 'M.Sc. Physics, B.Ed.'),
      teacher(delhi, 'Arvind Menon', MALE, 'SCI101', [7, 8], 'M.Sc. Chemistry, B.Ed.'),
      teacher(delhi, 'Neelam Gupta', FEMALE, 'SCI101', [6], 'B.Sc. Biology, B.Ed.'),
      teacher(delhi, 'Sunita Rao', FEMALE, 'ENG101', [9, 10], 'M.A. English, B.Ed.'),
      teacher(delhi, 'Thomas Mathew', MALE, 'ENG101', [7, 8], 'M.A. English, B.Ed.'),
      teacher(delhi, 'Ritu Arora', FEMALE, 'ENG101', [6], 'B.A. English, B.Ed.'),
      teacher(delhi, 'Farhan Qureshi', MALE, 'SST101', [9, 10], 'M.A. History, B.Ed.'),
      teacher(delhi, 'Lakshmi Iyer', FEMALE, 'SST101', [7, 8], 'M.A. Geography, B.Ed.'),
      teacher(delhi, 'Gurpreet Singh', MALE, 'SST101', [6], 'B.A. Political Science, B.Ed.'),
      teacher(delhi, 'Meena Tripathi', FEMALE, 'HIN101', [9, 10], 'M.A. Hindi, B.Ed.'),
      teacher(delhi, 'Suresh Pandey', MALE, 'HIN101', [7, 8], 'M.A. Hindi, B.Ed.'),
      teacher(delhi, 'Anjali Mishra', FEMALE, 'HIN101', [6], 'B.A. Hindi, B.Ed.'),
      teacher(delhi, 'Vikram Desai', MALE, 'CS101', [9, 10], 'M.C.A.'),
      teacher(delhi, 'Shreya Banerjee', FEMALE, 'CS101', [7, 8], 'B.Tech. Computer Science'),
      teacher(delhi, 'Nikhil Kulkarni', MALE, 'CS101', [6], 'B.C.A., B.Ed.'),
    ],
  },
  {
    name: 'Green Valley School',
    code: 'GVS-PUNE',
    domain: pune,
    address: 'Baner Road, Pune',
    phone: '+91 20 5550 0128',
    numberPrefix: 'GV-',
    admin: { name: 'Sneha Kulkarni', email: `admin@${pune}` },
    classes: [6, 7, 8],
    sections: ['A'],
    studentsPerSection: 18,
    termFee: 9800,
    teachers: [
      teacher(pune, 'Rohan Deshpande', MALE, 'MATH101', [6, 7, 8], 'M.Sc. Mathematics, B.Ed.'),
      teacher(pune, 'Pooja Shinde', FEMALE, 'SCI101', [6, 7, 8], 'M.Sc. Botany, B.Ed.'),
      teacher(pune, 'Maria Fernandes', FEMALE, 'ENG101', [6, 7, 8], 'M.A. English, B.Ed.'),
      teacher(pune, 'Sanjay Patil', MALE, 'SST101', [6, 7, 8], 'M.A. History, B.Ed.'),
      teacher(pune, 'Usha Pawar', FEMALE, 'HIN101', [6, 7, 8], 'M.A. Hindi, B.Ed.'),
      teacher(pune, 'Aditya Bhosale', MALE, 'CS101', [6, 7, 8], 'B.E. Computer Science'),
    ],
  },
];

export const BOYS =
  'Aarav Vivaan Aditya Arjun Reyansh Ishaan Kabir Dhruv Krish Rohan Yash Harsh Zaid Karan Manav Nikhil Om Pranav Samar Tanish Ved Armaan Jai Laksh'.split(' ');
export const GIRLS =
  'Ananya Diya Aadhya Saanvi Myra Ira Kavya Riya Navya Anika Tara Meher Sara Pari Ishita Nandini Khushi Prisha Zoya Avni Mahi Shruti Trisha Jiya'.split(' ');
export const SURNAMES =
  'Verma Gupta Patel Singh Khan Reddy Iyer Nair Das Mehta Joshi Chopra Bose Kapoor Yadav Saxena Pillai Sethi Malik Bhatt Rana Dutta Jain Thakur Fernandes Ansari Ghosh Chauhan'.split(' ');
export const FATHERS =
  'Rakesh Sanjay Anil Vinod Prakash Imran Ramesh Ashok Mahesh Sunil Naveen Harish Dinesh Ajay Salim Joseph'.split(' ');
export const MOTHERS =
  'Seema Rekha Pooja Nisha Geeta Shabnam Radha Asha Vandana Swati Smita Archana Preeti Jyoti Farah Alka'.split(' ');
export const AREAS =
  'Sector 9|Sector 14|Lake View Colony|Station Road|Gandhi Nagar|Model Town|Shanti Kunj|MG Road'.split('|');
