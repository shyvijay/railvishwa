import type {Metadata} from 'next';
import './globals.css';
export const metadata:Metadata={title:'RailVishwa — Virtual railway journeys',description:'A simulated Deccan Queen journey from Pune to Mumbai.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>;}
