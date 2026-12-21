// Firebase - Trans Tour Gestão de Frota
// O firebaseConfig identifica o aplicativo; a segurança é controlada por Authentication + regras do Firestore.
const firebaseConfig = {
  apiKey: "AIzaSyDA5oS8hzawijS43G91OZPEhvD-Up2VsTc",
  authDomain: "trans-tour-gestao-de-frota.firebaseapp.com",
  projectId: "trans-tour-gestao-de-frota",
  storageBucket: "trans-tour-gestao-de-frota.firebasestorage.app",
  messagingSenderId: "471477467214",
  appId: "1:471477467214:web:8794e96ad346b97d112b1f",
  measurementId: "G-EW324LB8D9"
};

firebase.initializeApp(firebaseConfig);
window.ttFirebase = {
  auth: firebase.auth(),
  db: firebase.firestore(),
  FieldValue: firebase.firestore.FieldValue
};
