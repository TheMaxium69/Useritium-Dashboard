export interface DashUser {
  id: number;
  username: string;
  displayname: string;
  email: string;
  pp: string | null;
  emailVerified: boolean;
  memberSince: string;
}

export interface DashEmail {
  id: number;
  email: string;
  isVerif: boolean;
  isPrimary: boolean;
}

export interface DashPrestation {
  id: number;
  title: string;
  subTitle: string;
  status: 'active' | 'pending' | 'expired';
  progresseColor: string;
  startDate: string;
  endDate: string;
  price: string;
}

export interface DashServer {
  id: number;
  type: string;
  numero: string;
  ip: string;
  status: 'online' | 'offline' | 'maintenance';
  progresseColor: string;
  os: string;
  cpu: string;
  ram: string;
  location: string;
}

export interface DashGame {
  id: number;
  name: string;
  image: string;
  status: 'active' | 'expired';
  expiresAt: string;
}

export interface DashNote {
  id: number;
  title: string;
  content: string;
  updatedAt: string;
  color: string;
}

export interface DashMessage {
  id: number;
  from: string;
  subject: string;
  preview: string;
  date: string;
  read: boolean;
}

export interface DashDocument {
  id: number;
  name: string;
  type: string;
  size: string;
  updatedAt: string;
  icon: string;
}

export interface DashLinkedService {
  service: string;
  username: string;
  image: string;
  linkedAt: string;
}

/* ─── Fake data ─────────────────────────────────────────── */

export const FAKE_USER: DashUser = {
  id: 1,
  username: 'MaximeTournier',
  displayname: 'Maxime Tournier',
  email: 'mxmtournier@gmail.com',
  pp: null,
  emailVerified: true,
  memberSince: '2023-04-12',
};

export const FAKE_EMAILS: DashEmail[] = [
  { id: 1, email: 'mxmtournier@gmail.com',   isVerif: true,  isPrimary: true  },
  { id: 2, email: 'maxime@tyrolium.fr',       isVerif: true,  isPrimary: false },
  { id: 3, email: 'contact@useritium.fr',     isVerif: false, isPrimary: false },
];

export const FAKE_PRESTATIONS: DashPrestation[] = [
  {
    id: 1, title: 'Maintenance Site Web', subTitle: 'tyrolium.fr',
    status: 'active', progresseColor: '#22c55e',
    startDate: '2024-01-01', endDate: '2025-01-01', price: '49€/mois',
  },
  {
    id: 2, title: 'Développement API REST', subTitle: 'api.useritium.fr',
    status: 'active', progresseColor: '#22c55e',
    startDate: '2024-03-15', endDate: '2025-03-15', price: '120€/mois',
  },
  {
    id: 3, title: 'Audit Sécurité', subTitle: 'Rapport trimestriel',
    status: 'pending', progresseColor: '#f59e0b',
    startDate: '2024-06-01', endDate: '2024-09-01', price: '350€',
  },
];

export const FAKE_SERVERS: DashServer[] = [
  {
    id: 1, type: 'VPS', numero: '001', ip: '185.28.45.12',
    status: 'online', progresseColor: '#22c55e',
    os: 'Debian 12', cpu: '4 vCPU', ram: '8 Go', location: 'Paris, FR',
  },
  {
    id: 2, type: 'VPS', numero: '002', ip: '185.28.45.13',
    status: 'online', progresseColor: '#22c55e',
    os: 'Ubuntu 24.04', cpu: '2 vCPU', ram: '4 Go', location: 'Paris, FR',
  },
  {
    id: 3, type: 'Dédié', numero: '003', ip: '91.134.56.78',
    status: 'maintenance', progresseColor: '#f59e0b',
    os: 'Debian 11', cpu: '8 cœurs', ram: '32 Go', location: 'Strasbourg, FR',
  },
];

export const FAKE_GAMES: DashGame[] = [
  { id: 1, name: 'Minecraft Java',      image: 'assets/tyrolium-ui/projects/Gamenium.png', status: 'active',  expiresAt: '2025-12-31' },
  { id: 2, name: 'Valheim',             image: 'assets/tyrolium-ui/projects/Gamenium.png', status: 'active',  expiresAt: '2025-09-30' },
  { id: 3, name: 'Counter-Strike 2',    image: 'assets/tyrolium-ui/projects/Gamenium.png', status: 'expired', expiresAt: '2024-01-15' },
];

export const FAKE_NOTES: DashNote[] = [
  { id: 1, title: 'Idées projet Alpha', content: 'Restructurer l\'API d\'authentification pour le SSO v2...', updatedAt: '2025-06-20', color: '#fffbeb' },
  { id: 2, title: 'Todo déploiement',   content: 'Vérifier les migrations DB avant mise en prod...', updatedAt: '2025-06-18', color: '#f0fdf4' },
  { id: 3, title: 'Réunion équipe',     content: 'Points abordés : refonte dashboard, nouvelles APIs...', updatedAt: '2025-06-15', color: '#eff6ff' },
  { id: 4, title: 'Contacts clients',   content: 'Jean Dupont - jean@example.com - SolidServ...', updatedAt: '2025-06-10', color: '#fdf4ff' },
];

export const FAKE_MESSAGES: DashMessage[] = [
  { id: 1, from: 'Support Tyrolium', subject: 'Votre ticket #4821 a été résolu', preview: 'Bonjour, nous avons bien résolu votre problème...', date: '2025-06-23', read: false },
  { id: 2, from: 'SolidServ',        subject: 'Renouvellement serveur VPS-001',  preview: 'Votre serveur expire dans 7 jours...', date: '2025-06-22', read: false },
  { id: 3, from: 'Gamenium',         subject: 'Nouvelle mise à jour disponible', preview: 'La version 2.4.1 est disponible...', date: '2025-06-20', read: true  },
  { id: 4, from: 'Useritium',        subject: 'Connexion depuis un nouvel appareil', preview: 'Une connexion a été détectée depuis...', date: '2025-06-19', read: true },
];

export const FAKE_DOCUMENTS: DashDocument[] = [
  { id: 1, name: 'Contrat_SolidServ_2024.pdf', type: 'PDF',  size: '1.2 Mo',  updatedAt: '2024-12-01', icon: 'ri-file-pdf-line' },
  { id: 2, name: 'Facture_Jan_2025.pdf',        type: 'PDF',  size: '320 Ko',  updatedAt: '2025-01-31', icon: 'ri-file-pdf-line' },
  { id: 3, name: 'Backup_config.zip',           type: 'ZIP',  size: '4.8 Mo',  updatedAt: '2025-05-10', icon: 'ri-folder-zip-line' },
  { id: 4, name: 'Rapport_securite_Q1.docx',    type: 'DOCX', size: '856 Ko',  updatedAt: '2025-04-02', icon: 'ri-file-word-line' },
  { id: 5, name: 'presentation.pptx',           type: 'PPTX', size: '2.1 Mo',  updatedAt: '2025-03-15', icon: 'ri-file-ppt-line' },
];

export const FAKE_LINKED_SERVICES: DashLinkedService[] = [
  { service: 'TyroServ',  username: 'MaxT',      image: 'assets/tyrolium-ui/projects/TyroServ.png',  linkedAt: '2023-08-14' },
  { service: 'Gamenium',  username: 'MaximeTG',  image: 'assets/tyrolium-ui/projects/Gamenium.png',  linkedAt: '2024-01-22' },
];
