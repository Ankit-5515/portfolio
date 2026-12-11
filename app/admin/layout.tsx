export const metadata={title:"Portfolio Studio",robots:{index:false,follow:false}};
export default function AdminLayout({children}:{children:React.ReactNode}){
  return <main className="shell studio-shell">{children}</main>;
}
