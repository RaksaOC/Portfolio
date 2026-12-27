// Structured project details for the full-screen viewer (ImageLightbox.vue), keyed like projects.items.
// Every field is optional; the viewer only shows what's there:
//   summary     one-line overview
//   org         organisation / client it was built for
//   (where it was built is `builtAt` in src/data/projects.js, shown with its logo)
//   role        my role
//   platform    web / mobile / desktop / CLI ...
//   users       who uses it / scale
//   highlights  key features (list)
//   shots       captions for individual screenshots, keyed by file name (e.g. '3.jpg'); screenshots
//               without one are shown centred on their own
// Avoid the characters { } @ | in the text (vue-i18n syntax).

export const en = {
  fields: {
    overview: 'Overview',
    org: 'Organisation',
    builtAt: 'Built at',
    role: 'My role',
    platform: 'Platform',
    users: 'Users',
    year: 'Year',
    highlights: 'Highlights',
    stack: 'Tech stack',
    screenshot: 'Screenshot',
  },
  details: {
    spacebar: {
      summary: 'Notes, drawings, slides and lessons in one app.',
      platform: 'Web, on computers and phones',
      highlights: ['Notes with equations, tables and code that runs', 'A canvas without edges, and slides in 18 looks', 'Turns a PDF into a lesson with demos, quizzes and an exam', 'Quiz games for 2 to 40 players', 'Works offline, and AI agents can connect'],
      shots: { '1.jpg': 'Home: every project is a planet', '2.jpg': 'A note with an equation, a table and Python that runs', '3.jpg': 'The canvas', '4.jpg': 'Slides', '5.jpg': 'A lesson made from a PDF', '6.jpg': 'The landing page' },
    },
    groundControl: {
      summary: 'A desktop for your server, over plain SSH.',
      platform: 'macOS, Windows and Linux',
      highlights: ['Nothing is installed on the server', 'Shows what is broken, what it breaks, and the fix', 'Go back to any minute of the last 31 days', 'Deploys wait until the app is healthy, or undo themselves', 'A demo that runs in the browser'],
      shots: { '1.jpg': 'Monitor: the server at a glance', '2.jpg': 'The map: what depends on what', '3.jpg': 'A problem and its fix', '4.jpg': 'Website: a deploy, step by step', '5.jpg': 'The terminal', '6.jpg': 'Databases', '7.jpg': 'Website: rewinding the last 31 days', '8.jpg': 'The website' },
    },
    tactile: {
      summary: 'One small app that turns a MacBook\'s hardware into tools.',
      platform: 'macOS 14 or later, on Apple silicon MacBooks',
      highlights: ['Hold a key and the trackpad becomes a control pad', 'Snap layouts, clipboard history and menu bar stats', 'Tools for the lid, the notch, the ports and even a slap', 'Finds big files and duplicates, and cleans them with a swipe', 'Mac widgets in three looks'],
      shots: { '1.jpg': 'The control pad, lit up on the trackpad', '2.jpg': 'Window snapping', '3.jpg': 'Clipboard history', '4.jpg': 'Lid shut, still working', '5.jpg': 'The widgets', '6.jpg': 'Cleaning the disk by swiping', '7.jpg': 'Overview: every sensor, live' },
    },
    osde: {
      summary: 'A search engine that finds open-source projects from a plain description.',
      platform: 'Web',
      highlights: ['Five search methods side by side, from Boolean to hybrid', 'Shows why each repository matched', 'PageRank and HITS over the links between repositories', 'Admin pipeline that collects, indexes and releases the data'],
    },
    roadDamage: {
      summary: 'Finds cracks and potholes in a road photo and scores how urgent the repair is.',
      platform: 'Web',
      highlights: ['Each photo is cut into 40 squares and checked one by one', 'Softmax, SVM and neural networks compared on the same road', 'Repair priority from 0 to 10', 'Reports with a place on the map'],
    },
    qss: {
      summary: 'A PDF vault whose key is shared between people with quantum states.',
      platform: 'Web',
      highlights: ['Key sharing on GHZ states, simulated with Qiskit', 'Detects an eavesdropper and stops', 'Opens with everyone, or any k of N', 'Post-quantum key exchange (ML-KEM-768) and AES-256-GCM'],
    },
    mlmupc: {
      summary: 'A ministry-wide HR platform that takes civil-servant administration fully digital.',
      org: 'Ministry of Land Management, Urban Planning and Construction',
      role: 'Full-stack developer and project technical lead',
      platform: 'Web and mobile',
      users: 'Nearly 3,000 officers',
      highlights: ['Attendance with QR check-in and check-out', 'Leave and request workflows', 'Digital civil-servant records'],
    },
    nis: {
      summary: 'A government HR platform with on-site biometric check-ins connected to the cloud.',
      org: 'National Institute of Statistics',
      role: 'Full-stack developer and project technical lead',
      platform: 'Web, mobile and face-scanner terminals',
      users: '500+ officers',
      highlights: ['Attendance, leave and personnel records', 'Face-scanner terminals paired with the cloud', 'Real-time check-ins'],
    },
    ccn: {
      summary: 'The national registration and licensing platform for nurses in Cambodia.',
      org: 'Cambodian Council of Nurses',
      role: 'Mobile developer, building the Flutter app and owning its store releases',
      platform: 'iOS and Android',
      users: 'Nurses nationwide',
      highlights: ['Registration and membership applications', 'Licence and CPD applications with multi-step approvals', 'QR-verifiable certificates'],
    },
    phumiyerng: {
      summary: 'A community tourism and marketplace app for rural Cambodia.',
      org: 'LASED III, a Royal Government of Cambodia land programme backed by the World Bank',
      role: 'Full-stack developer',
      platform: 'Mobile and web',
      users: '19 rural communities',
      highlights: ['Community trips and homestays', 'Farm-fresh products marketplace', 'Every community on one platform'],
    },
    komplex: {
      summary: 'An education platform built for Khmer students.',
      platform: 'Web and mobile',
      users: 'Khmer students',
      highlights: ['Curriculum-aligned interactive lessons', 'AI tutor', 'Study utilities and community features'],
    },
    quicknews: {
      summary: 'A news app delivering credible news from verified creators.',
      role: 'Full stack dev. and Tech. Operations intern',
      platform: 'Web',
      highlights: ['News from verified creators', 'Credibility-first reading experience'],
    },
    grandCineplex: {
      summary: 'A cinema operations web app with an interface for every role.',
      platform: 'Web',
      users: 'Customers, cashiers and managers',
      highlights: ['Browse and reserve tickets', 'Cashier payments with ABA PayWay', 'Manager tools for running the cinema'],
    },
    grandCineplexDba: {
      summary: 'A custom database administration tool for Grand Cineplex.',
      platform: 'Web',
      highlights: ['Dashboard', 'Roles and permissions', 'Query console', 'Schema visualisation'],
    },
    vMenu: {
      summary: 'Digital ordering and management for restaurants.',
      platform: 'Web',
      users: 'Diners, chefs, cashiers and owners',
      highlights: ['Scan a QR code to order', 'Live orders for the kitchen', 'One bill per table for the cashier', 'Three microservices with CI/CD, staging and monitoring'],
    },
    jouEm: {
      summary: 'A fruit-merging puzzle game rooted in Cambodian culture.',
      platform: 'Game',
      highlights: ['Traditional Khmer fruits', 'Ancient temple setting', 'Game backend with Express and MongoDB'],
    },
    lms: {
      summary: 'A desktop learning management system.',
      platform: 'Desktop',
      users: 'Admins, teachers and students',
      highlights: ['Course management', 'Student enrolment', 'Teacher assignments', 'Separate admin, teacher and student apps'],
    },
    dakLouk: {
      summary: 'An offline marketplace app for merchants and buyers.',
      platform: 'Mobile, works offline',
      users: 'Merchants and buyers',
      highlights: ['Product listings and ordering', 'Live streams', 'Posts'],
    },
    quizzy: {
      summary: 'Educational games and quizzes made for kids.',
      platform: 'Web',
      users: 'Kids',
      highlights: ['Interactive games and quizzes', 'Colourful animations', 'Fun sound effects'],
    },
    bestWay: {
      summary: 'A company website for a Cambodian logistics firm.',
      org: 'BestWay, a logistics company in Cambodia',
      platform: 'Web',
      highlights: ['Company profile', 'Services showcase'],
    },
  },
}

export const km = {
  fields: {
    overview: 'ទិដ្ឋភាពទូទៅ',
    org: 'ស្ថាប័ន',
    builtAt: 'អភិវឌ្ឍនៅ',
    role: 'តួនាទីរបស់ខ្ញុំ',
    platform: 'វេទិកា',
    users: 'អ្នកប្រើប្រាស់',
    year: 'ឆ្នាំ',
    highlights: 'ចំណុចសំខាន់ៗ',
    stack: 'បច្ចេកវិទ្យា',
    screenshot: 'រូបថតអេក្រង់',
  },
  details: {
    spacebar: {
      summary: 'កំណត់ត្រា គំនូរ ស្លាយ និងមេរៀន ក្នុងកម្មវិធីតែមួយ។',
      platform: 'វេប លើកុំព្យូទ័រ និងទូរស័ព្ទ',
      highlights: ['កំណត់ត្រាដែលមានសមីការ តារាង និងកូដដែលដំណើរការ', 'ផ្ទាំងគំនូរគ្មានព្រំដែន និងស្លាយ ១៨ រចនាប័ទ្ម', 'ប្តូរ PDF ទៅជាមេរៀនដែលមានការសាកល្បង សំណួរ និងការប្រឡង', 'ហ្គេមសំណួរសម្រាប់អ្នកលេង ២ ដល់ ៤០ នាក់', 'ប្រើបានទោះគ្មានអ៊ីនធឺណិត ហើយភ្នាក់ងារ AI អាចភ្ជាប់បាន'],
      shots: { '1.jpg': 'ទំព័រដើម៖ គម្រោងនីមួយៗជាភពមួយ', '2.jpg': 'កំណត់ត្រាដែលមានសមីការ តារាង និង Python', '3.jpg': 'ផ្ទាំងគំនូរ', '4.jpg': 'ស្លាយ', '5.jpg': 'មេរៀនដែលបង្កើតពី PDF', '6.jpg': 'ទំព័រណែនាំ' },
    },
    groundControl: {
      summary: 'ផ្ទៃតុសម្រាប់ server របស់អ្នក តាម SSH ធម្មតា។',
      platform: 'macOS, Windows និង Linux',
      highlights: ['មិនដំឡើងអ្វីលើ server ទេ', 'បង្ហាញអ្វីដែលខូច អ្វីដែលរងផលប៉ះពាល់ និងវិធីជួសជុល', 'ត្រឡប់ទៅនាទីណាមួយក្នុង ៣១ ថ្ងៃចុងក្រោយ', 'ការដាក់ឱ្យដំណើរការរង់ចាំរហូតដល់កម្មវិធីដំណើរការល្អ ឬត្រឡប់វិញដោយខ្លួនឯង', 'មានការសាកល្បងក្នុងកម្មវិធីរុករក'],
      shots: { '1.jpg': 'Monitor៖ ស្ថានភាព server', '2.jpg': 'ផែនទី៖ អ្វីពឹងផ្អែកលើអ្វី', '3.jpg': 'បញ្ហា និងវិធីជួសជុល', '4.jpg': 'គេហទំព័រ៖ ការដាក់ឱ្យដំណើរការម្តងមួយជំហាន', '5.jpg': 'Terminal', '6.jpg': 'មូលដ្ឋានទិន្នន័យ', '7.jpg': 'គេហទំព័រ៖ ត្រឡប់ទៅ ៣១ ថ្ងៃចុងក្រោយ', '8.jpg': 'គេហទំព័រ' },
    },
    tactile: {
      summary: 'កម្មវិធីតូចមួយដែលប្រែក្លាយផ្នែករឹងរបស់ MacBook ទៅជាឧបករណ៍ប្រើប្រាស់។',
      platform: 'macOS 14 ឡើងទៅ លើ MacBook ដែលប្រើ Apple silicon',
      highlights: ['សង្កត់គ្រាប់ចុចមួយ ហើយ trackpad ក្លាយជាផ្ទាំងបញ្ជា', 'ការរៀបផ្ទាំងវីនដូ ប្រវត្តិចម្លង និងស្ថិតិលើរបារម៉ឺនុយ', 'ឧបករណ៍សម្រាប់គម្រប notch រន្ធដោត និងសូម្បីតែការទះ', 'រកឯកសារធំៗ និងឯកសារស្ទួន ហើយសម្អាតដោយការអូស', 'វីដជិត Mac មាន ៣ រចនាប័ទ្ម'],
      shots: { '1.jpg': 'ផ្ទាំងបញ្ជាភ្លឺលើ trackpad', '2.jpg': 'ការរៀបផ្ទាំងវីនដូ', '3.jpg': 'ប្រវត្តិចម្លង', '4.jpg': 'បិទគម្រប នៅតែដំណើរការ', '5.jpg': 'វីដជិត', '6.jpg': 'សម្អាតឯកសារដោយការអូស', '7.jpg': 'ទិដ្ឋភាពទូទៅ៖ ឧបករណ៍ចាប់សញ្ញាទាំងអស់' },
    },
    osde: {
      summary: 'ម៉ាស៊ីនស្វែងរកគម្រោងកូដចំហ ពីការរៀបរាប់ធម្មតា។',
      platform: 'វេប',
      highlights: ['វិធីស្វែងរក ៥ ប្រៀបធៀបគ្នា ពី Boolean ដល់ hybrid', 'បង្ហាញមូលហេតុដែលគម្រោងនីមួយៗត្រូវគ្នា', 'PageRank និង HITS លើតំណរវាងគម្រោង', 'ផ្នែកគ្រប់គ្រងសម្រាប់ប្រមូល និងធ្វើបច្ចុប្បន្នភាពទិន្នន័យ'],
    },
    roadDamage: {
      summary: 'រកស្នាមប្រេះ និងក្រហូងក្នុងរូបថតផ្លូវ ហើយវាយតម្លៃភាពបន្ទាន់នៃការជួសជុល។',
      platform: 'វេប',
      highlights: ['រូបថតនីមួយៗត្រូវបានកាត់ជា ៤០ ការ៉េ ហើយពិនិត្យម្តងមួយៗ', 'ប្រៀបធៀប Softmax, SVM និងបណ្តាញប្រសាទ', 'អាទិភាពជួសជុលពី ០ ដល់ ១០', 'របាយការណ៍ជាមួយទីតាំងលើផែនទី'],
    },
    qss: {
      summary: 'ទូសុវត្ថិភាព PDF ដែលកូនសោត្រូវបានចែករំលែកដោយស្ថានភាពកង់ទិច។',
      platform: 'វេប',
      highlights: ['ចែករំលែកកូនសោលើស្ថានភាព GHZ ដោយ Qiskit', 'រកឃើញអ្នកលួចស្តាប់ ហើយបញ្ឈប់', 'បើកដោយទាំងអស់គ្នា ឬ k ក្នុងចំណោម N', 'ML-KEM-768 និង AES-256-GCM'],
    },
    mlmupc: {
      summary: 'វេទិកាគ្រប់គ្រងធនធានមនុស្សទូទាំងក្រសួង ដែលធ្វើឱ្យរដ្ឋបាលមន្ត្រីរាជការក្លាយជាឌីជីថលទាំងស្រុង។',
      org: 'ក្រសួងរៀបចំដែនដី នគរូបនីយកម្ម និងសំណង់',
      role: 'អ្នកអភិវឌ្ឍ Full-stack និងប្រធានផ្នែកបច្ចេកទេសនៃគម្រោង',
      platform: 'វេប និងទូរសព្ទ',
      users: 'មន្ត្រីជិត ៣.០០០ នាក់',
      highlights: ['ចុះវត្តមានចូល-ចេញដោយស្កេន QR', 'ដំណើរការច្បាប់ឈប់សម្រាក និងសំណើ', 'ប្រវត្តិរូបមន្ត្រីរាជការជាឌីជីថល'],
    },
    nis: {
      summary: 'វេទិកាធនធានមនុស្សរបស់រដ្ឋាភិបាល ដែលភ្ជាប់ការចុះវត្តមានជីវមាត្រនៅទីតាំងទៅកាន់ប្រព័ន្ធក្លោដ។',
      org: 'វិទ្យាស្ថានជាតិស្ថិតិ ក្រសួងផែនការ',
      role: 'អ្នកអភិវឌ្ឍ Full-stack និងប្រធានផ្នែកបច្ចេកទេសនៃគម្រោង',
      platform: 'វេប ទូរសព្ទ និងម៉ាស៊ីនស្កេនមុខ',
      users: 'មន្ត្រីជាង ៥០០ នាក់',
      highlights: ['វត្តមាន ច្បាប់ឈប់សម្រាក និងប្រវត្តិរូបបុគ្គលិក', 'ម៉ាស៊ីនស្កេនមុខភ្ជាប់ជាមួយប្រព័ន្ធក្លោដ', 'ការចុះវត្តមានភ្លាមៗ'],
    },
    ccn: {
      summary: 'វេទិកាចុះឈ្មោះ និងផ្តល់អាជ្ញាប័ណ្ណថ្នាក់ជាតិសម្រាប់គិលានុបដ្ឋាកនៅកម្ពុជា។',
      org: 'គណៈគិលានុបដ្ឋាកកម្ពុជា',
      role: 'អ្នកអភិវឌ្ឍកម្មវិធីទូរសព្ទ បង្កើតកម្មវិធី Flutter និងទទួលខុសត្រូវការដាក់ឱ្យប្រើប្រាស់',
      platform: 'iOS និង Android',
      users: 'គិលានុបដ្ឋាកទូទាំងប្រទេស',
      highlights: ['ការចុះឈ្មោះ និងស្នើសុំសមាជិកភាព', 'ស្នើសុំអាជ្ញាប័ណ្ណ និង CPD តាមការអនុម័តច្រើនជំហាន', 'វិញ្ញាបនបត្រដែលអាចផ្ទៀងផ្ទាត់តាម QR'],
    },
    phumiyerng: {
      summary: 'កម្មវិធីទេសចរណ៍សហគមន៍ និងទីផ្សារសម្រាប់តំបន់ជនបទកម្ពុជា។',
      org: 'គម្រោង LASED III របស់រាជរដ្ឋាភិបាលកម្ពុជា ក្រោមការគាំទ្ររបស់ធនាគារពិភពលោក',
      role: 'អ្នកអភិវឌ្ឍ Full-stack',
      platform: 'ទូរសព្ទ និងវេប',
      users: 'សហគមន៍ជនបទចំនួន ១៩',
      highlights: ['ដំណើរកម្សាន្ត និងផ្ទះស្នាក់នៅក្នុងសហគមន៍', 'ទីផ្សារផលិតផលស្រស់ៗពីកសិករ', 'សហគមន៍ទាំងអស់នៅលើវេទិកាតែមួយ'],
    },
    komplex: {
      summary: 'វេទិកាអប់រំដែលបង្កើតឡើងសម្រាប់សិស្សខ្មែរ។',
      platform: 'វេប និងទូរសព្ទ',
      users: 'សិស្សខ្មែរ',
      highlights: ['មេរៀនអន្តរកម្មស្របតាមកម្មវិធីសិក្សា', 'គ្រូបង្រៀន AI', 'ឧបករណ៍ជំនួយការសិក្សា និងមុខងារសហគមន៍'],
    },
    quicknews: {
      summary: 'កម្មវិធីព័ត៌មានដែលផ្តល់ព័ត៌មានគួរឱ្យទុកចិត្តពីអ្នកបង្កើតមាតិកាដែលបានផ្ទៀងផ្ទាត់។',
      role: 'កម្មសិក្សាការីអ្នកអភិវឌ្ឍ Full-stack និងប្រតិបត្តិការបច្ចេកទេស',
      platform: 'វេប',
      highlights: ['ព័ត៌មានពីអ្នកបង្កើតមាតិកាដែលបានផ្ទៀងផ្ទាត់', 'បទពិសោធន៍អានដែលផ្តោតលើភាពគួរឱ្យទុកចិត្ត'],
    },
    grandCineplex: {
      summary: 'កម្មវិធីវេបគ្រប់គ្រងប្រតិបត្តិការរោងភាពយន្ត ដែលមានចំណុចប្រទាក់សម្រាប់គ្រប់តួនាទី។',
      platform: 'វេប',
      users: 'អតិថិជន អ្នកគិតលុយ និងអ្នកគ្រប់គ្រង',
      highlights: ['រកមើល និងកក់សំបុត្រ', 'ការទូទាត់តាម ABA PayWay សម្រាប់អ្នកគិតលុយ', 'ឧបករណ៍សម្រាប់អ្នកគ្រប់គ្រងរោងភាពយន្ត'],
    },
    grandCineplexDba: {
      summary: 'ឧបករណ៍គ្រប់គ្រងមូលដ្ឋានទិន្នន័យផ្ទាល់ខ្លួនសម្រាប់ Grand Cineplex។',
      platform: 'វេប',
      highlights: ['ផ្ទាំងគ្រប់គ្រង', 'តួនាទី និងសិទ្ធិ', 'កុងសូលសំណួរ', 'ការបង្ហាញរចនាសម្ព័ន្ធទិន្នន័យ'],
    },
    vMenu: {
      summary: 'ការកម្ម៉ង់ និងគ្រប់គ្រងភោជនីយដ្ឋានបែបឌីជីថល។',
      platform: 'វេប',
      users: 'អតិថិជន ចុងភៅ អ្នកគិតលុយ និងម្ចាស់',
      highlights: ['ស្កេន QR ដើម្បីកម្ម៉ង់', 'ការកម្ម៉ង់ផ្ទាល់សម្រាប់ផ្ទះបាយ', 'វិក្កយបត្រតែមួយក្នុងមួយតុ', 'Microservices បី ជាមួយ CI/CD, staging និងការតាមដាន'],
    },
    jouEm: {
      summary: 'ហ្គេមផ្គុំផ្លែឈើដែលចាក់ឫសក្នុងវប្បធម៌កម្ពុជា។',
      platform: 'ហ្គេម',
      highlights: ['ផ្លែឈើខ្មែរប្រពៃណី', 'បរិយាកាសប្រាសាទបុរាណ', 'ផ្នែកខាងក្រោយហ្គេមដោយ Express និង MongoDB'],
    },
    lms: {
      summary: 'ប្រព័ន្ធគ្រប់គ្រងការសិក្សាលើកុំព្យូទ័រ។',
      platform: 'កុំព្យូទ័រ',
      users: 'អ្នកគ្រប់គ្រង គ្រូ និងសិស្ស',
      highlights: ['គ្រប់គ្រងវគ្គសិក្សា', 'ការចុះឈ្មោះសិស្ស', 'ការចាត់តាំងគ្រូ', 'កម្មវិធីដាច់ដោយឡែកសម្រាប់អ្នកគ្រប់គ្រង គ្រូ និងសិស្ស'],
    },
    dakLouk: {
      summary: 'កម្មវិធីទីផ្សារក្រៅបណ្តាញសម្រាប់អ្នកលក់ និងអ្នកទិញ។',
      platform: 'ទូរសព្ទ ដំណើរការក្រៅបណ្តាញ',
      users: 'អ្នកលក់ និងអ្នកទិញ',
      highlights: ['ការដាក់លក់ផលិតផល និងការកម្ម៉ង់', 'ការផ្សាយផ្ទាល់', 'ប្រកាស'],
    },
    quizzy: {
      summary: 'ហ្គេម និងសំណួរអប់រំសម្រាប់កុមារ។',
      platform: 'វេប',
      users: 'កុមារ',
      highlights: ['ហ្គេម និងសំណួរអន្តរកម្ម', 'ចលនាចម្រុះពណ៌', 'សំឡេងកម្សាន្ត'],
    },
    bestWay: {
      summary: 'គេហទំព័រក្រុមហ៊ុនសម្រាប់ក្រុមហ៊ុនដឹកជញ្ជូនមួយនៅកម្ពុជា។',
      org: 'BestWay ក្រុមហ៊ុនដឹកជញ្ជូននៅកម្ពុជា',
      platform: 'វេប',
      highlights: ['ប្រវត្តិក្រុមហ៊ុន', 'ការបង្ហាញសេវាកម្ម'],
    },
  },
}
