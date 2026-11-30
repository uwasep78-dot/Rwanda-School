export const stats = [
  { label: 'Students', value: '25K+', icon: 'grad' },
  { label: 'Companies', value: '1K+', icon: 'building' },
  { label: 'Internships', value: '5K+', icon: 'briefcase' },
  { label: 'Success Rate', value: '98%', icon: 'chart' },
];

export const companies = [
  { id: 1, name: 'MTN Rwanda', short: 'MTN', color: '#f5b301', sector: 'Telecommunications', location: 'Kigali' },
  { id: 2, name: 'BK Group', short: 'bk', color: '#1d6fe0', sector: 'Banking & Finance', location: 'Kigali' },
  { id: 3, name: 'REG', short: 'REG', color: '#16a34a', sector: 'Energy & Utilities', location: 'Musanze' },
  { id: 4, name: 'Tech Solutions Ltd.', short: 'TS', color: '#0a1e3c', sector: 'Information Technology', location: 'Kigali' },
  { id: 5, name: 'Kigali Heights Dev', short: 'KH', color: '#7c3aed', sector: 'Construction', location: 'Kigali' },
  { id: 6, name: 'RwandaAir', short: 'RA', color: '#0ea5e9', sector: 'Aviation & Tourism', location: 'Bugesera' },
  { id: 7, name: 'Cogebanque', short: 'CG', color: '#dc2626', sector: 'Banking & Finance', location: 'Kigali' },
  { id: 8, name: 'Inyange Industries', short: 'IN', color: '#ea580c', sector: 'Manufacturing', location: 'Rubavu' },
];

export const internships = [
  { id: 1, companyId: 1, title: 'Software Development Intern', field: 'Software Development', location: 'Kigali', duration: '6 months', vacancies: 5, deadline: 'Dec 15, 2025', type: 'Paid', posted: '2 days ago' },
  { id: 2, companyId: 2, title: 'IT Support Intern', field: 'IT & Networking', location: 'Kigali', duration: '6 months', vacancies: 3, deadline: 'Dec 20, 2025', type: 'Paid', posted: '3 days ago' },
  { id: 3, companyId: 3, title: 'Electrical Engineering Intern', field: 'Electrical Engineering', location: 'Musanze', duration: '6 months', vacancies: 2, deadline: 'Jan 10, 2026', type: 'Paid', posted: '5 days ago' },
  { id: 4, companyId: 4, title: 'Frontend Development Intern', field: 'Software Development', location: 'Kigali', duration: '4 months', vacancies: 4, deadline: 'Dec 28, 2025', type: 'Paid', posted: '1 day ago' },
  { id: 5, companyId: 6, title: 'Hospitality & Tourism Intern', field: 'Tourism & Hospitality', location: 'Bugesera', duration: '3 months', vacancies: 6, deadline: 'Jan 5, 2026', type: 'Unpaid', posted: '4 days ago' },
  { id: 6, companyId: 8, title: 'Food Processing Intern', field: 'Manufacturing', location: 'Rubavu', duration: '6 months', vacancies: 2, deadline: 'Jan 15, 2026', type: 'Paid', posted: '6 days ago' },
  { id: 7, companyId: 5, title: 'Civil Engineering Intern', field: 'Civil Engineering', location: 'Kigali', duration: '6 months', vacancies: 3, deadline: 'Dec 22, 2025', type: 'Paid', posted: '2 days ago' },
  { id: 8, companyId: 7, title: 'Accounting Intern', field: 'Finance & Accounting', location: 'Kigali', duration: '6 months', vacancies: 4, deadline: 'Jan 8, 2026', type: 'Paid', posted: '3 days ago' },
];

export const studentApplications = [
  { id: 1, internshipId: 1, status: 'Pending', applied: '2 weeks ago' },
  { id: 2, internshipId: 2, status: 'Pending', applied: '1 week ago' },
  { id: 3, internshipId: 4, status: 'Accepted', applied: '3 weeks ago' },
  { id: 4, internshipId: 7, status: 'Accepted', applied: '1 month ago' },
  { id: 5, internshipId: 3, status: 'Under Review', applied: '5 days ago' },
  { id: 6, internshipId: 8, status: 'Accepted', applied: '2 months ago' },
];

export const studentNotifications = [
  { id: 1, type: 'match', title: 'New matching opportunity', body: 'Electrical Engineering Intern at REG matches your profile.', time: '2m ago' },
  { id: 2, type: 'success', title: 'Your application is approved', body: 'Frontend Development Intern at Tech Solutions Ltd.', time: '1h ago' },
  { id: 3, type: 'message', title: 'New message from MTN Rwanda', body: 'Thank you for applying for the internship...', time: '2h ago' },
  { id: 4, type: 'deadline', title: 'Application deadline reminder', body: 'Software Development Intern at MTN Rwanda closes Dec 15, 2025.', time: '5h ago' },
  { id: 5, type: 'profile', title: 'Complete your profile', body: 'Add your certificate to reach 100% profile strength.', time: '1d ago' },
];

export const companyApplications = [
  { id: 1, student: 'Marie Uwimana', field: 'Electrical Technology', applied: '2h ago', status: 'Pending', avatar: '#f5b301' },
  { id: 2, student: 'Niyonkuru Eric', field: 'Automotive Technology', applied: '3h ago', status: 'Review', avatar: '#1d6fe0' },
  { id: 3, student: 'Mukamana Aline', field: 'IT', applied: '5h ago', status: 'Shortlisted', avatar: '#16a34a' },
  { id: 4, student: 'Habimana Jean', field: 'Software Development', applied: '1d ago', status: 'Accepted', avatar: '#7c3aed' },
  { id: 5, student: 'Uwase Divine', field: 'Networking', applied: '1d ago', status: 'Pending', avatar: '#ea580c' },
];

export const conversations = [
  {
    id: 1, name: 'Tech Solutions Ltd.', online: true, last: 'Thank you for the opportunity…', time: '10:24',
    thread: [
      { from: 'them', text: 'Hello Jean, thank you for applying for the internship. We would like to schedule an interview.', time: '10:20' },
      { from: 'me', text: 'Thank you! I am available next week.', time: '10:24' },
    ],
  },
  {
    id: 2, name: 'REG', online: false, last: 'We are pleased to inform you…', time: '09:18',
    thread: [
      { from: 'them', text: 'We are pleased to inform you that your application has been shortlisted.', time: '09:15' },
      { from: 'them', text: 'Please prepare your academic documents for the interview.', time: '09:18' },
    ],
  },
  {
    id: 3, name: 'MTN Rwanda', online: true, last: 'Your interview is scheduled…', time: 'Yesterday',
    thread: [
      { from: 'them', text: 'Your interview is scheduled for Monday at 9:00 AM at our Kigali office.', time: 'Yesterday' },
      { from: 'me', text: 'Confirmed. I will be there on time.', time: 'Yesterday' },
    ],
  },
];

export const recentMessages = [
  { id: 1, from: 'Jean Claude', text: 'Thank you for the opportunity…', time: '2h ago', avatar: '#1d6fe0' },
  { id: 2, from: 'Marie Uwimana', text: 'I have submitted my documents.', time: '4h ago', avatar: '#f5b301' },
  { id: 3, from: 'Niyonkuru Eric', text: 'When does the internship start?', time: '1d ago', avatar: '#16a34a' },
];

export const adminActivities = [
  { id: 1, type: 'company', text: 'New company registration — Inyange Industries', time: '2 min ago', color: '#16a34a' },
  { id: 2, type: 'payment', text: 'Payment approved — Premium plan, Tech Solutions Ltd.', time: '5 min ago', color: '#1d6fe0' },
  { id: 3, type: 'application', text: 'New application — Software Development Intern at MTN Rwanda', time: '8 min ago', color: '#f5b301' },
  { id: 4, type: 'verification', text: 'Company verified — RwandaAir', time: '1h ago', color: '#7c3aed' },
  { id: 5, type: 'student', text: 'New student registration — Jean Claude Maniraguha', time: '2h ago', color: '#ea580c' },
];

export const adminStats = [
  { label: 'Students', value: '25K+', color: '#1d6fe0', bg: '#e8f1fd', icon: 'grad' },
  { label: 'Companies', value: '1K+', color: '#e5484d', bg: '#fdebec', icon: 'building' },
  { label: 'Vacancies', value: '850+', color: '#16a34a', bg: '#e7f6ec', icon: 'briefcase' },
  { label: 'Applications', value: '12K+', color: '#f5b301', bg: '#fef6e0', icon: 'chart' },
];

export const chartData = [
  { month: 'Jan', applications: 620, companies: 30 },
  { month: 'Feb', applications: 810, companies: 38 },
  { month: 'Mar', applications: 1150, companies: 46 },
  { month: 'Apr', applications: 980, companies: 52 },
  { month: 'May', applications: 1420, companies: 60 },
  { month: 'Jun', applications: 1680, companies: 72 },
  { month: 'Jul', applications: 2100, companies: 85 },
];

export const adminUsers = [
  { id: 1, name: 'Jean Claude Maniraguha', email: 'jeanclaude@student.rw', role: 'Student', status: 'Active', joined: 'Oct 12, 2025' },
  { id: 2, name: 'Marie Uwimana', email: 'marie.uwimana@student.rw', role: 'Student', status: 'Active', joined: 'Oct 14, 2025' },
  { id: 3, name: 'Tech Solutions Ltd.', email: 'hr@techsolutions.rw', role: 'Company', status: 'Active', joined: 'Sep 30, 2025' },
  { id: 4, name: 'Niyonkuru Eric', email: 'eric.n@student.rw', role: 'Student', status: 'Pending', joined: 'Nov 2, 2025' },
  { id: 5, name: 'Inyange Industries', email: 'contact@inyange.rw', role: 'Company', status: 'Pending', joined: 'Nov 5, 2025' },
  { id: 6, name: 'Admin — Platform Team', email: 'admin@internconnect.rw', role: 'Admin', status: 'Active', joined: 'Aug 1, 2025' },
];

export const subscriptions = [
  { id: 1, plan: 'Free', price: 'RWF 0', period: '/month', features: ['3 active vacancies', '10 applications per vacancy', 'Basic support'], current: false },
  { id: 2, plan: 'Premium', price: 'RWF 100,000', period: '/month', features: ['Unlimited vacancies', 'Unlimited applications', 'Priority support', 'Featured listings', 'Analytics dashboard'], current: true },
  { id: 3, plan: 'Enterprise', price: 'RWF 250,000', period: '/month', features: ['Everything in Premium', 'Dedicated account manager', 'API access', 'Custom branding'], current: false },
];

export function companyById(id) {
  return companies.find((c) => c.id === id);
}

export function internshipWithCompany(id) {
  const job = internships.find((i) => i.id === id);
  return job ? { ...job, company: companyById(job.companyId) } : null;
}
