"use client";

export default function GlobalError({reset}:{reset:()=>void}){
  return <html lang="en"><body style={{margin:"4rem auto",padding:"0 1.25rem",maxWidth:"42rem",fontFamily:"system-ui",background:"#080808",color:"#f2f2f2"}}>
    <h1>The portfolio couldn’t load.</h1><p>Please try again.</p>
    <button onClick={reset}>Retry</button>
  </body></html>;
}
