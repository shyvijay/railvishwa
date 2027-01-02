import type {Metadata} from 'next';
import './globals.css';
export const metadata:Metadata={title:'RailVishwa — Virtual railway journeys',description:'See where your train is by the timetable, from the window, the cab and above: eleven pairs of trains across Maharashtra.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>;}
