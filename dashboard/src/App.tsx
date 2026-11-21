import { Routes, Route, Link } from 'react-router-dom';
export default function App() { return <><h1>Site Time Limiter</h1><Routes><Route path="/" element={<Link to="/login">Parent sign in</Link>}/><Route path="/login" element={<p>Sign in</p>}/><Route path="/dashboard" element={<p>Your devices</p>}/></Routes></>; }
