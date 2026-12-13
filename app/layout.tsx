import type {Metadata} from 'next';
export const metadata: Metadata = {
  title:'مسیرا | زبان و پذیرش تحصیلی',
  description:'برنامه شخصی زبان، رزومه و جست‌وجوی استاد و فاند در یک مسیر.',
  icons:{icon:'/assets/masira.svg'}
};
export default function RootLayout({children}:{children:React.ReactNode}) {
  return <html lang="fa" dir="rtl"><head><link rel="stylesheet" href="/styles.css"/><link rel="stylesheet" href="/theme.css"/><link rel="stylesheet" href="/exam-player.css"/><link rel="stylesheet" href="/ux-refresh.css"/><link rel="stylesheet" href="/exam-center-refresh.css"/><link rel="stylesheet" href="/cambridge-library.css"/><link rel="stylesheet" href="/cambridge-player.css"/></head><body>{children}</body></html>;
}
