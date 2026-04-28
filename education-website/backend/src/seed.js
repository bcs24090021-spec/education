require('dotenv').config();

const bcryptjs = require('bcryptjs');
const User = require('./models/User');
const Book = require('./models/Book');
const Course = require('./models/Course');
const CourseResource = require('./models/CourseResource');
const Order = require('./models/Order');
const ForumPost = require('./models/ForumPost');
const UserProgress = require('./models/UserProgress');
const Announcement = require('./models/Announcement');
const { connectDB } = require('./db');

const courses = [
  {
    code: 'CS101',
    name: 'Introduction to Programming',
    subject: 'Computer Science',
    instructor: 'Dr. Alan Turing',
    credits: 3,
    description: 'Fundamentals of Python, algorithms, and data structures.',
  },
  {
    code: 'MATH205',
    name: 'Advanced Calculus',
    subject: 'Mathematics',
    instructor: 'Prof. Marie Curie',
    credits: 3,
    description: 'Multivariable calculus, differential equations, and vector analysis.',
  },
  {
    code: 'BUS301',
    name: 'Marketing Strategies',
    subject: 'Business',
    instructor: 'Dr. Peter Drucker',
    credits: 3,
    description: 'Consumer behavior analysis and global marketing campaign design.',
  },
];

const courseResources = [
  {
    subject: 'Computer Science',
    course_code: 'CS101',
    module_title: 'Introduction to Programming',
    resource_type: 'video_tutorial',
    title: 'Python Basics: Variables and Data Types',
    content_url: 'https://www.youtube.com/watch?v=kqtZrmDKaOc',
    week_label: 'Week 1',
    duration: '14 min',
  },
  {
    subject: 'Computer Science',
    course_code: 'CS101',
    module_title: 'Introduction to Programming',
    resource_type: 'lecture_note',
    title: 'Python Syntax and Functions - Full Notes',
    content_url: 'https://drive.google.com/file/d/python-notes-101.pdf',
    week_label: 'Week 1',
  },
  {
    subject: 'Computer Science',
    course_code: 'CS101',
    module_title: 'Introduction to Programming',
    resource_type: 'interactive_quiz',
    title: 'Variables and Loops - Chapter 1 Quiz',
    content_url: 'https://quizlet.com/cs101-ch1',
    week_label: 'Week 1',
    quiz_questions: [
      { question: 'Which keyword starts a loop in Python?', options: ['for', 'loop', 'iterate', 'range'], correct: 0 },
    ],
  },
  {
    subject: 'Computer Science',
    course_code: 'CS101',
    module_title: 'Data Structures',
    resource_type: 'video_tutorial',
    title: 'Understanding Arrays and Lists',
    content_url: 'https://www.youtube.com/watch?v=JoHdtpEqBug',
    week_label: 'Week 3',
    duration: '18 min',
  },
  {
    subject: 'Computer Science',
    course_code: 'CS101',
    module_title: 'Data Structures',
    resource_type: 'lecture_note',
    title: 'Stacks, Queues, and Linked Lists',
    content_url: 'https://drive.google.com/file/d/ds-notes-102.pdf',
    week_label: 'Week 3',
  },
  {
    subject: 'Mathematics',
    course_code: 'MATH205',
    module_title: 'Advanced Calculus',
    resource_type: 'video_tutorial',
    title: 'Multivariable Calculus Introduction',
    content_url: 'https://www.youtube.com/watch?v=TrcCbdWwCBc',
    week_label: 'Week 1',
    duration: '22 min',
  },
  {
    subject: 'Mathematics',
    course_code: 'MATH205',
    module_title: 'Advanced Calculus',
    resource_type: 'lecture_note',
    title: 'Partial Derivatives and Gradients',
    content_url: 'https://drive.google.com/file/d/calculus-notes-205.pdf',
    week_label: 'Week 1',
  },
  {
    subject: 'Mathematics',
    course_code: 'MATH205',
    module_title: 'Advanced Calculus',
    resource_type: 'interactive_quiz',
    title: 'Derivatives and Integration - Problem Set',
    content_url: 'https://quizlet.com/math205-ps1',
    week_label: 'Week 2',
  },
  {
    subject: 'Mathematics',
    course_code: 'MATH205',
    module_title: 'Differential Equations',
    resource_type: 'video_tutorial',
    title: 'Solving First-Order ODEs',
    content_url: 'https://www.youtube.com/watch?v=2W2LkNqm4c0',
    week_label: 'Week 4',
    duration: '19 min',
  },
  {
    subject: 'Mathematics',
    course_code: 'MATH205',
    module_title: 'Differential Equations',
    resource_type: 'lecture_note',
    title: 'Linear and Nonlinear ODE Solutions',
    content_url: 'https://drive.google.com/file/d/ode-notes-206.pdf',
    week_label: 'Week 4',
  },
  {
    subject: 'Business',
    course_code: 'BUS301',
    module_title: 'Marketing Strategies',
    resource_type: 'video_tutorial',
    title: 'Consumer Behavior Analysis',
    content_url: 'https://www.youtube.com/watch?v=S3hQPLmkLvw',
    week_label: 'Week 1',
    duration: '16 min',
  },
  {
    subject: 'Business',
    course_code: 'BUS301',
    module_title: 'Marketing Strategies',
    resource_type: 'lecture_note',
    title: 'Segmentation, Targeting, and Positioning',
    content_url: 'https://drive.google.com/file/d/marketing-notes-301.pdf',
    week_label: 'Week 2',
  },
  {
    subject: 'Business',
    course_code: 'BUS301',
    module_title: 'Marketing Strategies',
    resource_type: 'interactive_quiz',
    title: 'Marketing Case Studies - Quiz',
    content_url: 'https://quizlet.com/bus301-cases',
    week_label: 'Week 2',
  },
];

const books = [
  { title: 'Introduction to Algorithms', author: 'Thomas H. Cormen', category: 'Computer Science', price: 89.99, stock_quantity: 15, isbn: '9780262046305', publisher: 'MIT Press', year: 2022, description: 'Core algorithms reference for undergraduate study.' },
  { title: 'The C Programming Language', author: 'Brian W. Kernighan', category: 'Computer Science', price: 59.99, stock_quantity: 12, isbn: '9780131103627', publisher: 'Pearson', year: 2015, description: 'A classic text for programming fundamentals.' },
  { title: 'Design Patterns', author: 'Gang of Four', category: 'Software Engineering', price: 74.99, stock_quantity: 8, isbn: '9780201633610', publisher: 'Addison-Wesley', year: 2003, description: 'Reusable object-oriented software patterns.' },
  { title: 'Clean Code', author: 'Robert C. Martin', category: 'Software Engineering', price: 54.99, stock_quantity: 20, isbn: '9780132350884', publisher: 'Prentice Hall', year: 2008, description: 'Practical software craftsmanship habits.' },
  { title: 'Calculus: Early Transcendentals', author: 'James Stewart', category: 'Mathematics', price: 99.99, stock_quantity: 10, isbn: '9781285741550', publisher: 'Cengage', year: 2015, description: 'Main textbook for advanced calculus students.' },
  { title: 'Linear Algebra Done Right', author: 'Sheldon Axler', category: 'Mathematics', price: 69.99, stock_quantity: 7, isbn: '9783319110790', publisher: 'Springer', year: 2014, description: 'A modern approach to proof-based linear algebra.' },
];

async function seed() {
  try {
    await connectDB();
    console.log('Connected to MongoDB');

    await Promise.all([
      User.deleteMany({}),
      Book.deleteMany({}),
      Course.deleteMany({}),
      CourseResource.deleteMany({}),
      Order.deleteMany({}),
      ForumPost.deleteMany({}),
      UserProgress.deleteMany({}),
      Announcement.deleteMany({}),
    ]);

    const hashedPassword = await bcryptjs.hash('password123', 10);
    const users = await User.create([
      {
        username: 'haziq.student',
        email: 'haziq@university.edu',
        password_hash: hashedPassword,
        role: 'student',
        name: 'Ahmad Haziq',
        studentId: 'S20240101',
        program: 'Computer Science',
        year: 2,
        bio: 'Passionate about AI and web development.',
        gpa: 3.67,
        creditsEarned: 62,
        creditsRequired: 120,
        expectedGrad: 'May 2027',
        standing: "Dean's List",
      },
      {
        username: 'admin',
        email: 'admin@university.edu',
        password_hash: hashedPassword,
        role: 'admin',
        name: 'Admin User',
        status: 'active',
      },
      {
        username: 'moderator',
        email: 'mod@university.edu',
        password_hash: hashedPassword,
        role: 'moderator',
        name: 'Forum Moderator',
        status: 'active',
      },
      {
        username: 'sara.student',
        email: 'sara@university.edu',
        password_hash: hashedPassword,
        role: 'student',
        name: 'Sara Osman',
        studentId: 'S20240102',
        program: 'Business Administration',
        year: 1,
        gpa: 3.45,
      },
    ]);

    const createdBooks = await Book.create(books);
    const createdCourseDefs = await Course.create(courses);
    const createdResources = await CourseResource.create(courseResources);

    const orders = await Order.create([
      {
        user_id: users[0]._id,
        total_amount: 149.98,
        status: 'completed',
        items: [
          { book_id: createdBooks[0]._id, quantity: 1, price_at_purchase: 89.99 },
          { book_id: createdBooks[3]._id, quantity: 1, price_at_purchase: 59.99 },
        ],
      },
      {
        user_id: users[0]._id,
        total_amount: 54.99,
        status: 'pending',
        items: [{ book_id: createdBooks[1]._id, quantity: 1, price_at_purchase: 54.99 }],
      },
    ]);

    const forumPosts = await ForumPost.create([
      {
        user_id: users[0]._id,
        title: 'How to approach Data Structures?',
        content: 'I am struggling with understanding linked lists. Any good resources or tips?',
        category: 'Question',
        tags: ['CS101', 'Data Structures'],
        status: 'approved',
      },
      {
        user_id: users[3]._id,
        title: 'Best practices for business case studies',
        content: 'Looking for recommendations on case study analysis frameworks.',
        category: 'Discussion',
        tags: ['BUS301'],
        status: 'approved',
      },
      {
        user_id: users[0]._id,
        title: 'Study group for CS301 - OS',
        content: 'Anyone interested in forming a study group for Operating Systems? Let us meet at the library.',
        category: 'Announcement',
        tags: ['Study Group'],
        status: 'approved',
      },
    ]);

    const progress = await UserProgress.create([
      { user_id: users[0]._id, course_id: createdResources[0]._id, progress_percentage: 100, modules_completed: 12, total_modules: 12 },
      { user_id: users[0]._id, course_id: createdResources[1]._id, progress_percentage: 78, modules_completed: 12, total_modules: 16 },
      { user_id: users[0]._id, course_id: createdResources[2]._id, progress_percentage: 55, modules_completed: 11, total_modules: 20 },
    ]);

    const announcements = await Announcement.create([
      {
        type: 'warning',
        title: 'Final exam timetable released',
        body: 'Semester 2 final examination slots are now available in the portal.',
      },
      {
        type: 'info',
        title: 'New course materials available',
        body: 'Fresh lecture notes and quizzes were uploaded across active courses.',
      },
      {
        type: 'success',
        title: 'Mid-semester results published',
        body: 'Students can now review their updated GPA and academic standing.',
      },
    ]);

    console.log('Seed complete');
    console.log(`Users: ${users.length}`);
    console.log(`Books: ${createdBooks.length}`);
    console.log(`Courses: ${createdCourseDefs.length}`);
    console.log(`Course Resources: ${createdResources.length}`);
    console.log(`Orders: ${orders.length}`);
    console.log(`Forum Posts: ${forumPosts.length}`);
    console.log(`User Progress: ${progress.length}`);
    console.log(`Announcements: ${announcements.length}`);
    console.log('Default student login: haziq@university.edu / password123');
    console.log('Default admin login: admin@university.edu / password123');
    console.log('Default moderator login: mod@university.edu / password123');
    process.exit(0);
  } catch (err) {
    console.error('Seed error:', err.message);
    process.exit(1);
  }
}

seed();
