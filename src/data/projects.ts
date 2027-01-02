// Every project on the site. Used by the Projects section (src/sections/Projects.vue) and by the AI assistant's
// knowledge base (server/services/knowledge.ts), so both always describe the same work.

// Translation key for each project's description (src/i18n/*.ts → projects.items.<key>)
import type { BuiltAt, Project } from '../models'

export const descKeys: Record<number, string> = {
  17: 'mlmupc',
  18: 'nis',
  19: 'ccn',
  20: 'phumiyerng',
  1: 'komplex',
  2: 'quicknews',
  3: 'grandCineplex',
  4: 'grandCineplexDba',
  5: 'vMenu',
  6: 'jouEm',
  7: 'lms',
  8: 'dakLouk',
  10: 'quizzy',
  12: 'bestWay',
  21: 'osde',
  22: 'roadDamage',
  23: 'qss',
  24: 'spacebar',
  25: 'tactile',
  26: 'groundControl',
}

// Where a project was built (`builtAt` below): its logo in the viewer; names in src/i18n → projects.builtAt.<key>.
// `cadt` marks a school project.
export const BUILT_AT: Record<BuiltAt, string> = {
  camcyber: '/images/experience/camcyber.png',
  quicknews: '/images/experience/quicknews.png',
  cadt: '/images/experience/cadt.png',
}

export const projects: Project[] = [
  // Work: government and national-scale platforms (CamCyber Digital Tech Team)
  {
    number: 17,
    builtAt: 'camcyber',
    title: 'MLMUPC HRM',
    frame: 'none', // its shots are designed store art: shown in a 3D frame of the theme's stuff, not on a device
    year: 2026,
    mainImage: '/images/projects/mlmupc-hrm/cover.jpg',
    image: [
      '/images/projects/mlmupc-hrm/1.jpg',
      '/images/projects/mlmupc-hrm/2.jpg',
      '/images/projects/mlmupc-hrm/3.jpg',
      '/images/projects/mlmupc-hrm/4.jpg',
      '/images/projects/mlmupc-hrm/5.jpg',
    ],
    techStack: ['Angular', 'NestJS', 'Flutter', 'PostgreSQL', 'Redis', 'Socket.IO', 'Docker'],
    description:
      'A ministry-wide human resource management platform for the Ministry of Land Management, Urban Planning and Construction, digitising attendance, leave, requests and civil servant records for nearly 3,000 officers across web and mobile. Full-stack developer and project technical lead.',
  },
  {
    number: 18,
    builtAt: 'camcyber',
    title: 'NIS HRM',
    frame: 'none', // its shots are designed store art: shown in a 3D frame of the theme's stuff, not on a device
    year: 2026,
    mainImage: '/images/projects/nis-hrm/cover.jpg',
    image: [
      '/images/projects/nis-hrm/store-1.jpg',
      '/images/projects/nis-hrm/store-2.jpg',
      '/images/projects/nis-hrm/store-3.jpg',
      '/images/projects/nis-hrm/2-km.jpg',
      '/images/projects/nis-hrm/3-km.jpg',
    ],
    techStack: ['Angular', 'NestJS', 'Flutter', 'PostgreSQL', 'Socket.IO', 'Python', 'Raspberry Pi'],
    description:
      'A government HR platform for the National Institute of Statistics under the Ministry of Planning, serving 500+ officers with attendance, leave and personnel records, plus a face scanner integration that pairs on-site biometric terminals with the cloud for real-time check-ins. Full-stack developer and project technical lead.',
  },
  {
    number: 19,
    builtAt: 'camcyber',
    title: 'CCN',
    frame: 'none', // its shots are designed store art: shown in a 3D frame of the theme's stuff, not on a device
    year: 2026,
    mainImage: '/images/projects/ccn/cover.jpg',
    image: [
      '/images/projects/ccn/store-2.jpg',
      '/images/projects/ccn/store-3.jpg',
      '/images/projects/ccn/store-4.jpg',
      '/images/projects/ccn/store-1.jpg',
    ],
    techStack: ['Flutter', 'Dart', 'Firebase', 'App Store', 'Google Play'],
    description:
      'The national registration and licensing platform of the Cambodian Council of Nurses, letting nurses nationwide register, apply for membership, licences and CPD, and receive QR-verifiable certificates through multi-step approval workflows. Mobile developer, building the Flutter app and owning its iOS and Android releases to the App Store and Google Play.',
  },
  {
    number: 20,
    builtAt: 'camcyber',
    title: 'PhumiYerng',
    frame: 'none', // its shots are designed store art: shown in a 3D frame of the theme's stuff, not on a device
    year: 2026,
    mainImage: '/images/projects/phumiyerng/cover.jpg',
    image: ['/images/projects/phumiyerng/km-1.jpg', '/images/projects/phumiyerng/km-2.jpg', '/images/projects/phumiyerng/km-3.jpg'],
    techStack: ['Flutter', 'Angular', 'NestJS', 'PostgreSQL', 'Redis', 'Firebase', 'Socket.IO'],
    description:
      'A community tourism and marketplace app supporting LASED III, a Royal Government of Cambodia land programme backed by the World Bank, bringing 19 rural communities onto one platform to promote their trips, homestays and farm-fresh products.',
  },
  // Work: clients
  // My own, up here with the work
  {
    number: 24,
    title: 'Spacebar',
    year: 2026,
    mainImage: '/images/projects/spacebar/cover.jpg',
    image: [
      '/images/projects/spacebar/1.jpg',
      '/images/projects/spacebar/2.jpg',
      '/images/projects/spacebar/3.jpg',
      '/images/projects/spacebar/4.jpg',
      '/images/projects/spacebar/5.jpg',
      '/images/projects/spacebar/6.jpg',
    ],
    videos: ['/videos/projects/spacebar.mp4'],
    techStack: ['Next.js', 'TypeScript', 'JavaScript', 'Three.js', 'SQLite', 'Docker', 'MCP'],
    description:
      'Notes, drawings, slides and lessons, all in one place. Notes run code and draw graphs, the canvas has no edges, a phone becomes the camera and the slide remote, and a PDF turns into a lesson with demos, quizzes and an exam. Any lesson can become a game for up to 40 players. It works offline, and AI agents can connect to it.',
    githubLink: 'https://github.com/RaksaOC/Spacebar',
    ytLink: 'https://spacebar.chanraksa.com',
  },
  {
    number: 26,
    title: 'Ground Control',
    year: 2026,
    mainImage: '/images/projects/ground-control/cover.jpg',
    image: [
      '/images/projects/ground-control/1.jpg',
      '/images/projects/ground-control/2.jpg',
      '/images/projects/ground-control/3.jpg',
      '/images/projects/ground-control/4.jpg',
      '/images/projects/ground-control/5.jpg',
      '/images/projects/ground-control/6.jpg',
      '/images/projects/ground-control/7.jpg',
      '/images/projects/ground-control/8.jpg',
    ],
    videos: ['/videos/projects/ground-control.mp4'],
    techStack: ['Electron', 'JavaScript', 'Node.js', 'Docker', 'SSH', 'Three.js'],
    description:
      "Runs a Linux server from a desktop with a dock and windows. Apps, containers, logs, files, databases and a terminal, a map of what depends on what, a timeline that goes back 31 days, and deploys that undo themselves when the new version isn't healthy. It works over plain SSH, so nothing is installed on the server. Free and open source, for macOS, Windows and Linux.",
    githubLink: 'https://github.com/RaksaOC/Ground-Control',
    ytLink: 'https://ground-control.chanraksa.com',
  },
  {
    number: 25,
    title: 'Tactile',
    year: 2026,
    mainImage: '/images/projects/tactile/cover.jpg',
    image: [
      '/images/projects/tactile/1.jpg',
      '/images/projects/tactile/2.jpg',
      '/images/projects/tactile/3.jpg',
      '/images/projects/tactile/4.jpg',
      '/images/projects/tactile/5.jpg',
      '/images/projects/tactile/6.jpg',
      '/images/projects/tactile/7.jpg',
    ],
    techStack: ['Swift', 'SwiftUI', 'AppKit', 'WidgetKit', 'C', 'Three.js'],
    description:
      "A menu-bar app that turns a MacBook's trackpad, hinge, sensors and notch into tools: a control pad on the trackpad, window snapping, clipboard history, a living notch, closed-lid mode, storage cleaning by swiping, and 23 widgets for the desktop. One small open-source app instead of ten, with a landing page where a 3D Mac shows every tool.",
    githubLink: 'https://github.com/RaksaOC/Tactile',
    ytLink: 'https://tactile.chanraksa.com',
  },
  {
    number: 2,
    builtAt: 'quicknews',
    title: 'Quicknews',
    year: 2025,
    mainImage: '/images/projects/quicknews/cover.jpg',
    image: [
      '/images/projects/quicknews/1.JPG',
      '/images/projects/quicknews/2.png',
      '/images/projects/quicknews/3.png',
      '/images/projects/quicknews/4.png',
      '/images/projects/quicknews/5.png',
    ],
    techStack: ['Next.Js', 'Tailwind', 'Express.Js', 'PostgreSQL', 'Redis', 'Cloudflare'],
    description: 'An engaging news application delivering credible news by verified creators.',
    ytLink: 'https://quicknews-v1.netlify.app/',
  },
  {
    number: 12,
    title: 'BestWay',
    year: 2025,
    mainImage: '/images/projects/best-way/cover.jpg',
    image: ['/images/projects/best-way/1.png', '/images/projects/best-way/2.png', '/images/projects/best-way/3.png'],
    techStack: ['Next.Js', 'Tailwind'],
    description: 'A website for bestway a logistics company in Cambodia, for displaying information about the company and their services.',
    ytLink: 'https://www.bestway-global-kh.com',
  },
  // School projects, the most involved first
  {
    number: 5,
    builtAt: 'cadt',
    title: 'V-Menu',
    year: 2026,
    mainImage: '/images/projects/v-menu/cover.jpg',
    image: [
      '/images/projects/v-menu/1.jpg',
      '/images/projects/v-menu/2.jpg',
      '/images/projects/v-menu/3.jpg',
      '/images/projects/v-menu/4.jpg',
      '/images/projects/v-menu/5.jpg',
      '/images/projects/v-menu/6.jpg',
      '/images/projects/v-menu/7.jpg',
      '/images/projects/v-menu/8.jpg',
    ],
    videos: ['/videos/projects/v-menu.mp4', '/videos/projects/v-menu-devops.mp4'],
    techStack: ['Next.js', 'Express', 'TypeScript', 'MongoDB', 'Docker', 'GitHub Actions', 'Grafana'],
    description:
      'QR-code restaurant ordering: customers order from their table, the kitchen sees the queue, cashiers close bills and owners run menus, tables and staff across restaurants. Three microservices behind a Next.js frontend, each with its own MongoDB database, tested, scanned and deployed by a CI/CD pipeline and watched in Grafana.',
    githubLink: 'https://github.com/RaksaOC/V-Menu',
    ytLink: 'https://v-menu.chanraksa.com',
  },
  {
    number: 21,
    builtAt: 'cadt',
    title: 'Discovery Engine',
    year: 2026,
    mainImage: '/images/projects/osde/cover.jpg',
    image: ['/images/projects/osde/1.jpg', '/images/projects/osde/2.jpg', '/images/projects/osde/3.jpg'],
    techStack: ['Python', 'FastAPI', 'FAISS', 'Next.js', 'PostgreSQL', 'Docker'],
    description:
      'A search engine for open-source projects: describe what you want to build and it ranks over 8,000 GitHub repositories with Boolean, TF-IDF, BM25, semantic and hybrid search, shows why each one matched, and uses PageRank and HITS on the links between them.',
    githubLink: 'https://github.com/RaksaOC/Open-Source-Project-Discovery',
    ytLink: 'https://osde.chanraksa.com',
  },
  {
    number: 1,
    builtAt: 'cadt',
    title: 'KOMPLEX',
    year: 2025,
    mainImage: '/images/projects/komplex/cover.jpg?v=2',
    image: [
      '/images/projects/komplex/1.jpg',
      '/images/projects/komplex/2.jpg',
      '/images/projects/komplex/3.jpg',
      '/images/projects/komplex/4.jpg',
      '/images/projects/komplex/5.jpg',
      '/images/projects/komplex/6.jpg',
      '/images/projects/komplex/7.jpg',
      '/images/projects/komplex/8.jpg',
      '/images/projects/komplex/9.jpg',
    ],
    techStack: ['Next.js', 'TypeScript', 'Expo', 'Tailwind', 'Express.js', 'FastAPI', 'PostgreSQL', 'Redis'],
    description:
      'Free STEM lessons in Khmer that follow the national curriculum, made for understanding, not memorising. Short lessons come with diagrams, worked examples and quizzes, and next to them are an AI tutor and a place to ask each other. It comes in five looks drawn from Cambodia: a French-era villa, shadow puppets, the Central Market, Angkor at night and silk.',
    githubLink: 'https://github.com/KOMPLEX-KH/KOMPLEX.git',
    ytLink: 'https://komplex.chanraksa.com',
  },
  {
    number: 22,
    builtAt: 'cadt',
    title: 'Road Damage Classifier',
    year: 2026,
    mainImage: '/images/projects/road-damage/cover.jpg',
    image: [
      '/images/projects/road-damage/1.jpg',
      '/images/projects/road-damage/2.jpg',
      '/images/projects/road-damage/3.jpg',
      '/images/projects/road-damage/4.jpg',
    ],
    techStack: ['Python', 'scikit-learn', 'PyTorch', 'FastAPI', 'Next.js', 'PostgreSQL', 'MinIO'],
    description:
      'Upload a road photo and it is checked square by square for cracks and potholes by softmax, SVM and neural network models, then given a repair priority from 0 to 10. Reports are saved with their place on the map.',
    githubLink: 'https://github.com/RaksaOC/Road-Damage-Classifier',
    ytLink: 'https://road-damage.chanraksa.com',
  },
  {
    number: 23,
    builtAt: 'cadt',
    title: 'Quantum Secret Sharing',
    year: 2026,
    mainImage: '/images/projects/qss/cover.jpg',
    image: [
      '/images/projects/qss/1.jpg',
      '/images/projects/qss/2.jpg',
      '/images/projects/qss/3.jpg',
      '/images/projects/qss/4.jpg',
      '/images/projects/qss/5.jpg',
      '/images/projects/qss/6.jpg',
      '/images/projects/qss/7.jpg',
    ],
    videos: ['/videos/projects/qss.mp4'],
    techStack: ['Qiskit', 'Python', 'FastAPI', 'Next.js', 'Docker'],
    description:
      'A vault that encrypts a PDF and splits its key between several people over simulated quantum links (GHZ states in Qiskit), so it opens only when enough of them agree. An eavesdropper raises the error rate and the key exchange is aborted.',
    githubLink: 'https://github.com/RaksaOC/Quantum-Secret-Sharing',
    ytLink: 'https://qss.chanraksa.com',
  },
  {
    number: 3,
    builtAt: 'cadt',
    title: 'Grand Cineplex',
    year: 2026,
    mainImage: '/images/projects/grand-cineplex/cover.jpg?v=2',
    image: [
      '/images/projects/grand-cineplex/1.jpg',
      '/images/projects/grand-cineplex/2.jpg',
      '/images/projects/grand-cineplex/3.jpg',
      '/images/projects/grand-cineplex/4.jpg',
      '/images/projects/grand-cineplex/5.jpg',
      '/images/projects/grand-cineplex/6.jpg',
      '/images/projects/grand-cineplex/7.jpg',
      '/images/projects/grand-cineplex/8.jpg',
      '/images/projects/grand-cineplex/9.jpg',
    ],
    videos: ['/videos/projects/grand-cineplex.mp4'],
    sound: true,
    techStack: ['React', 'TypeScript', 'Three.js', 'Express.js', 'PostgreSQL', 'MinIO', 'Docker'],
    description:
      'A cinema from the front door to the back office. Guests walk into the hall in 3D, try the view from any seat before they book it, and get a ticket with a QR code. Cashiers sell at the counter on the same hall, and managers plan the screenings, rebuild the halls row by row in 3D and watch the takings. Payments are a demo.',
    githubLink: 'https://github.com/RaksaOC/Grand-Cineplex.git',
    ytLink: 'https://cineplex.chanraksa.com',
  },
  {
    number: 4,
    builtAt: 'cadt',
    title: 'Grand Cineplex DBA',
    year: 2026,
    mainImage: '/images/projects/grand-cineplex-dba/cover.jpg',
    image: ['/images/projects/grand-cineplex-dba/1.png'],
    videos: ['/videos/projects/grand-cineplex-dba.mp4'],
    techStack: ['Next.Js', 'PostgreSQL'],
    description:
      "A custom database management tool for managing Grand Cineplex's database with dashboard, roles, permissions, console and schema visualization.",
    githubLink: 'https://github.com/RaksaOC/Grand-Cineplex-DBA',
    ytLink: 'https://youtu.be/goEl2iz4AUI',
  },
  {
    number: 6,
    builtAt: 'cadt',
    title: 'Jou Em',
    year: 2025,
    mainImage: '/images/projects/jou-em/cover.jpg',
    image: [
      '/images/projects/jou-em/5-screen.png',
      '/images/projects/jou-em/4-screen.png',
      '/images/projects/jou-em/3-screen.png',
      '/images/projects/jou-em/2-screen.png',
      '/images/projects/jou-em/1-screen.png',
    ],
    techStack: ['Unity', 'C#', 'Express.js', 'MongoDB'],
    description:
      'A captivating fruit merging puzzle game inspired by the rich culture and landscapes of Cambodia, featuring traditional Khmer fruits in an ancient temple setting.',
    githubLink: 'https://github.com/Neitong/Fruit-Merge-Game.git',
    ytLink: 'https://raksaoc.github.io/Fruit-Merge-Website/',
  },
  {
    number: 7,
    builtAt: 'cadt',
    title: 'Learning Management System',
    year: 2025,
    mainImage: '/images/projects/lms/cover.jpg',
    image: [
      '/images/projects/lms/1.png',
      '/images/projects/lms/2.png',
      '/images/projects/lms/3.png',
      '/images/projects/lms/4.png',
      '/images/projects/lms/5.png',
    ],
    techStack: ['Java', 'JavaFX', 'MySQL'],
    description:
      'A feature-rich Learning Management System (LMS) for managing courses, student enrollments, and teacher assignments. Built with Java and JavaFX for a desktop interface, and MySQL as the backend for data management. The admin app controls all core features, while teacher and student apps focus on classroom interactions.',
    githubLink: 'https://github.com/RaksaOC/Learning-Management-System',
    ytLink: 'https://youtu.be/TtJ_sTZEOfY',
  },
  {
    number: 8,
    builtAt: 'cadt',
    title: 'Dak Louk',
    year: 2026,
    mainImage: '/images/projects/dak-louk/cover.jpg',
    image: ['/images/projects/dak-louk/1-screen.png'],
    videos: ['/videos/projects/dak-louk.mp4'],
    techStack: ['Flutter', 'SQLite'],
    description:
      'An offline marketplace flutter mobile application for merchants and buyers with product listing, ordering, live streams and posts system.',
    ytLink: 'https://youtube.com/shorts/3_a9yMMPTMU',
  },
  // My own
  {
    number: 10,
    title: 'Quizzy',
    year: 2025,
    mainImage: '/images/projects/quizzy/cover.jpg',
    image: [
      '/images/projects/quizzy/5.png',
      '/images/projects/quizzy/4.png',
      '/images/projects/quizzy/3.png',
      '/images/projects/quizzy/2.png',
      '/images/projects/quizzy/1.png',
    ],
    techStack: ['Next.js', 'Tailwind', 'Framer Motion'],
    description:
      'A beautiful, interactive web application built with Next.js featuring educational games and quizzes designed specifically for kids! This app provides an engaging learning experience with colorful animations, fun sound effects, and kid-friendly content.',
    githubLink: 'https://github.com/RaksaOC/Quizzy.git',
    ytLink: 'https://quizzy-orpin.vercel.app',
  },
]

// Featured projects, shown in this order: government platforms (17-20), Spacebar, Ground Control, Tactile, V-Menu,
// Grand Cineplex, Jou Em
export const featuredProjectNumbers = [17, 18, 19, 20, 24, 26, 25, 5, 3, 6]
