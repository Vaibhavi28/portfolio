/**
 * All site copy lives here. Edit this file to update the portfolio;
 * layout code never needs to change for content edits.
 *
 * Rules (enforced by tests in content.test.ts):
 * - Links must be https:// or mailto: — anything else is rejected at render time.
 * - No phone numbers. Keep personal contact details to email and profiles.
 * - Text is always rendered as plain text, never as HTML.
 */

/** Which avatar clip plays while a section is in view (desktop only). */
export type AvatarClip = 'idle' | 'point' | 'halfdraw' | 'nod';

export interface Link {
  label: string;
  href: string;
}

export interface Role {
  title: string;
  org: string;
  location: string;
  start: string;
  end: string;
  bullets: string[];
}

export interface Degree {
  school: string;
  degree: string;
  location: string;
  start: string;
  end: string;
  detail: string;
}

export interface Project {
  name: string;
  stack: string[];
  status: string;
  start: string;
  end: string;
  link?: Link;
  flagship?: boolean;
  bullets: string[];
}

export interface Publication {
  authors: string;
  title: string;
  venue: string;
  note: string;
}

export interface Profile {
  name: string;
  shortName: string;
  tagline: string;
  location: string;
  email: string;
  about: string[];
  links: Link[];
}

export const site = {
  domain: 'vaibhavikathepuri.tech',
  url: 'https://vaibhavikathepuri.tech',
} as const;

export const profile: Profile = {
  name: 'Vaibhavi Sanjay Kathepuri',
  shortName: 'Vaibhavi Kathepuri',
  tagline: 'Offensive security and AI security',
  location: 'State College, PA',
  email: 'kathepurivaibhavi@gmail.com',
  about: [
    'I break things so they can be built safer. I am a red team member at Penn State’s Competitive Cybersecurity Organization and an MS candidate in Cybersecurity Analytics and Operations.',
    'My work sits where offensive security meets AI: BinExplain, a secure-by-design binary analysis platform published at SIGCITE ’26, and RAGnark, an open-source auditing tool for retrieval-augmented AI systems.',
    'Before Penn State I investigated cybercrime with the Maharashtra Cyber Police, ran security audits for enterprise clients, and built penetration-testing automation as a red team intern.',
  ],
  links: [
    { label: 'Email', href: 'mailto:kathepurivaibhavi@gmail.com' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/vaibhavi-kathepuri-8126661ba/' },
    { label: 'GitHub', href: 'https://github.com/Vaibhavi28' },
    { label: 'BinExplain', href: 'https://binexplain.com/' },
  ],
};

export const education: Degree[] = [
  {
    school: 'Pennsylvania State University',
    degree: 'Master of Science in Cybersecurity Analytics and Operations',
    location: 'State College, PA',
    start: 'Aug 2025',
    end: 'May 2027',
    detail: 'GPA 4.0 / 4.0',
  },
  {
    school: 'University of Mumbai',
    degree: 'Bachelor of Technology in Cybersecurity',
    location: 'Mumbai, India',
    start: 'Dec 2021',
    end: 'Jun 2025',
    detail: 'GPA 3.4 / 4.0',
  },
];

export const experience: Role[] = [
  {
    title: 'Red Team Member',
    org: 'Competitive Cybersecurity Organization (CCSO), Penn State',
    location: 'State College, PA',
    start: 'Sep 2026',
    end: 'Present',
    bullets: [
      'Execute red team operations in semester-long red vs. blue competitions against other universities: network reconnaissance, exploitation and post-exploitation with no prior knowledge of the blue team’s environment.',
      'Pentest internal organizations in structured engagements, threat modeling to identify attack surfaces and producing findings reports with remediation guidance.',
      'Practice offensive security daily on HackTheBox machines and compete in CTF events across binary exploitation, web application attacks and forensics.',
    ],
  },
  {
    title: 'Cyber Crime Investigator Intern',
    org: 'Maharashtra Cyber Police',
    location: 'Mumbai, India',
    start: 'Aug 2024',
    end: 'Jan 2025',
    bullets: [
      'Investigated 10+ cybercrime cases (financial fraud, cryptocurrency scams, IP theft), tracing money trails and analyzing digital evidence; recovered 40% of stolen assets per case.',
      'Produced structured investigation and remediation reports, coordinated legal takedowns with law enforcement and issued cybersecurity awareness advisories.',
    ],
  },
  {
    title: 'Red Team Analyst Intern',
    org: 'Deepcytes Cyber Labs',
    location: 'London, UK (Remote)',
    start: 'Jun 2024',
    end: 'Dec 2024',
    bullets: [
      'Developed Python automation for penetration testing and secure SDLC workflows, including vulnerability scanning, alert triage and log parsing; shipped security fixes alongside developers.',
      'Analyzed network traffic in Wireshark to identify data-exfiltration risks, evaluated CVEs and mapped findings to the OWASP Top 10 and MITRE ATT&CK across AWS and cloud environments.',
    ],
  },
  {
    title: 'Information Security Analyst',
    org: 'V4WEB Cybersecurity',
    location: 'Mumbai, India',
    start: 'Feb 2024',
    end: 'Jul 2024',
    bullets: [
      'Ran monthly application and cloud security audits for 2 enterprise clients: threat modeling, firewall configuration review, antivirus posture and cloud backup integrity, documented with risk ratings and remediation guidance.',
      'Performed forensic analysis on 7+ compromised machines with Python scripts to parse logs and retrieve system artifacts, and contributed preventive and detective controls to engineering teams.',
    ],
  },
];

export const projects: Project[] = [
  {
    name: 'BinExplain',
    stack: ['Python', 'FastAPI', 'React', 'GCP', 'AWS', 'Nginx', 'Claude API'],
    status: 'Live',
    start: 'Mar 2026',
    end: 'Present',
    link: { label: 'binexplain.com', href: 'https://binexplain.com/' },
    flagship: true,
    bullets: [
      'Secure-by-design, browser-based static binary analysis platform detecting 8 vulnerability categories (buffer overflow, format string, use-after-free, heap spray, ROP gadgets) and 10+ CTF flag formats, with evidence-bounded AI hints through a multi-provider LLM fallback chain.',
      'Security guardrails: 3-layer file validation with magic-byte verification, rate limiting and zero binary execution, deployed with FastAPI, Nginx and Certbot behind a hardened CI/CD pipeline on GCP and AWS.',
      'A 24-category security knowledge base that makes binary analysis self-service for the reverse engineering community.',
    ],
  },
  {
    name: 'RAGnark',
    stack: ['Python', 'RAG', 'LLM', 'MITRE ATLAS'],
    status: 'Open source, in progress',
    start: 'Apr 2026',
    end: 'Present',
    bullets: [
      'Open-source auditing tool for retrieval-augmented AI systems that replaces manual reviews with continuous, automated assessment.',
      'Generates structured adversarial probe files across prompt injection, exfiltration and access-control bypass, mapped to MITRE ATLAS technique IDs with schema-validated batch generation.',
    ],
  },
  {
    name: 'PhishGame',
    stack: ['Python', 'FastAPI', 'React', 'Tailwind CSS', 'MongoDB', 'Gemini API'],
    status: 'Completed',
    start: 'Oct 2025',
    end: 'Dec 2025',
    bullets: [
      'Full-stack security awareness platform that uses the Gemini API to generate AI-driven phishing scenarios, with a scoring system that teaches users to spot and report phishing on their own.',
    ],
  },
];

export const publications: Publication[] = [
  {
    authors: 'Vaibhavi S. Kathepuri et al.',
    title:
      'BinExplain: Artifact-First AI Scaffolding for Novice Binary Exploitation in Capture-the-Flag Education',
    venue:
      'Proceedings of the 27th ACM Annual Conference on Cybersecurity and Information Technology Education (SIGCITE ’26), Wilmington, NC, November 2026',
    note: 'Accepted',
  },
];

export const certifications: string[] = [
  'Certified Ethical Hacker (CEH) — EC-Council',
  // TODO(Vaibhavi): confirm the issuer's spelling; the resume says "Encryptecl Cyber Guards".
  'Certified Web Penetration Tester — Encryptecl Cyber Guards',
  'Google Cybersecurity Professional — Google',
  'Digital Forensics Essentials — EC-Council',
  'AI Essentials — Google',
];

/** Resume sections in page order, with the avatar clip each one triggers. */
export const sections = [
  { id: 'about', title: 'About', avatar: 'idle' },
  { id: 'education', title: 'Education', avatar: 'idle' },
  { id: 'experience', title: 'Experience', avatar: 'halfdraw' },
  { id: 'projects', title: 'Projects', avatar: 'point' },
  { id: 'publications', title: 'Publications', avatar: 'idle' },
  { id: 'certifications', title: 'Certifications', avatar: 'idle' },
] as const satisfies readonly { id: string; title: string; avatar: AvatarClip }[];

export type SectionId = (typeof sections)[number]['id'];
