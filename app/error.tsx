"use client";
export default function ErrorPage({reset}:{reset:()=>void}){return <div className="shell inner-page"><h1>This page couldn’t load.</h1><button className="button" onClick={reset}>Try again</button></div>;}
