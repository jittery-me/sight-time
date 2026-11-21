// @vitest-environment jsdom
import { it,expect,afterEach,vi } from 'vitest';
import { render,screen,cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import App from './App';
import { clearToken,setToken } from './lib/auth';
vi.mock('./lib/api',()=>({apiFetch:vi.fn().mockResolvedValue({devices:[]}),jsonBody:JSON.stringify}));
afterEach(()=>{cleanup();clearToken();});
it('guards parent routes',async()=>{render(<MemoryRouter initialEntries={['/dashboard']}><App/></MemoryRouter>);expect(await screen.findByRole('button',{name:'Continue with Google'})).toBeTruthy();});
it('shows devices to an authenticated parent',async()=>{setToken('token');render(<MemoryRouter initialEntries={['/dashboard']}><App/></MemoryRouter>);expect(await screen.findByRole('heading',{name:'Devices'})).toBeTruthy();});
