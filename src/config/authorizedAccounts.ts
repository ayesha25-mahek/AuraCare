export interface AuthorizedVictim {
  id: string;
  name: string;
  email: string;
  role: 'victim';
  category: 'Category A' | 'Category B' | 'Category C';
  caseId: string;
}

export interface AuthorizedCounsellor {
  id: string;
  name: string;
  email: string;
  role: 'counselor';
  caseId: string;
}

export const AUTHORIZED_VICTIMS: AuthorizedVictim[] = [
  {
    id: 'e81a3d90-7d34-4b52-9c12-78d1f2a34561',
    name: 'Ayesha',
    email: 'ayeshamahek2509@gmail.com',
    role: 'victim',
    category: 'Category A',
    caseId: 'CASE-AYESHA-01'
  },
  {
    id: 'f92b4e01-8e45-4c63-9d23-89e2a3b45672',
    name: 'Mariya',
    email: 'mariyashireen@gmaik.com',
    role: 'victim',
    category: 'Category B',
    caseId: 'CASE-MARIYA-02'
  },
  {
    id: '0a3c5f12-9f56-4d74-ae34-9af3b4c56783',
    name: 'Adiba',
    email: 'adibaaddy@gmail.com',
    role: 'victim',
    category: 'Category C',
    caseId: 'CASE-ADIBA-03'
  },
  {
    id: '1b4d6a23-a067-4e85-bf45-ab04c5d67894',
    name: 'Nazneen',
    email: 'nazneennazzy@gmaik.con',
    role: 'victim',
    category: 'Category A',
    caseId: 'CASE-NAZNEEN-04'
  }
];

export const AUTHORIZED_COUNSELLOR: AuthorizedCounsellor = {
  id: '1374e290-383d-4e4f-bab3-642f610e84da',
  name: 'Nousheen',
  email: 'nousheenpg@gmail.com',
  role: 'counselor',
  caseId: 'STAFF-NOUSHEEN-01'
};

export function findAuthorizedVictimByEmail(email: string): AuthorizedVictim | undefined {
  return AUTHORIZED_VICTIMS.find(v => v.email.toLowerCase() === email.trim().toLowerCase());
}

export function findAuthorizedVictimById(id: string): AuthorizedVictim | undefined {
  return AUTHORIZED_VICTIMS.find(v => v.id === id);
}

export function isAuthorizedCounsellor(email: string): boolean {
  return AUTHORIZED_COUNSELLOR.email.toLowerCase() === email.trim().toLowerCase();
}
