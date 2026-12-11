import { contentSchema, type Content, type Project, type Room } from "./content";

function project(slug: string, title: string, category: string, description: string, fields: Partial<Project> = {}): Project {
  return { slug, title, category, description, subtitle: "", approach: "", status: "Project", tags: [],
    featured: false, visible: true, features: [], link: "", image: "", github: "", gallery: [], ...fields };
}
function room(slug: string, title: string, description: string, link: string, project = "", index = 0): Room {
  return { slug, title, description, link, project, visible: true, color: index % 2 ? "#ff5436" : "#d2d9e2",
    camera: [index * 11 + 3.8, 2.6, 6.9], target: [index * 11, 2, -2], fov: 44, duration: 1,
    image:"",model:"",modelPosition:[0,1.2,-2.2],modelRotation:[0,0,0],modelScale:1 };
}
export const seed: Content = contentSchema.parse({
  version: 1,
  profile: { name: "Ankit Kumar", brand: "AK.", headline: "Ideas deserve to exist.", subhead: "I engineer them into reality.",
    intro: "I'm Ankit Kumar, a Full-Stack Developer, AI/ML enthusiast and Co-founder of Evenjo. I build intelligent software, scalable digital products and meaningful technology experiences.",
    about: "I’m a Bachelor of Computer Applications student and co-founder of Evenjo. My work spans full-stack product engineering and applied machine learning, from helping people discover local events to exploring how software can support Antarctic research operations.",
    availability: "Open to opportunities", email: "", github: "", linkedin: "", image: "" },
  projects: [
    project("evenjo","Evenjo","Product engineering","An event discovery and community platform designed to connect people with meaningful events, communities and experiences.", {
      subtitle: "Co-founder and Developer", status: "Live product", featured: true, link: "https://evenjo.in",
      tags: ["React","Node.js","Express.js","MongoDB","Socket.IO","Tailwind CSS"],
      features: ["Event discovery and management","Community hubs","Real-time communication","Notifications","Authentication and profiles","Organizer tools","Responsive web experience"],
      approach: "Evenjo brings event discovery, organizer workflows and community interaction into one responsive application."
    }),
    project("polar-twin","POLAR TWIN","Research & engineering","A digital twin platform designed to support remote management and monitoring of Indian Antarctic research stations.",{
      status:"Research concept", featured:true, tags:["React","Three.js","Node.js","MongoDB","MQTT","Socket.IO"],
      features:["Proposed: 3D station visualization and MQTT telemetry","Proposed: resource forecasting and anomaly detection","Proposed: dependency simulation and intelligent alerts"],
      approach:"The concept combines a station model with telemetry and decision-support tools for remote operations."
    }),
    project("campusai","CampusAI","Artificial intelligence","An intelligent campus assistant designed to make university information more accessible through conversational AI.",{
      featured:true, tags:["Conversational AI","Information retrieval"],
      features:["University information retrieval","Streaming responses","Caching","Responsive chat interface"]
    }),
    project("dil-dekho","Dil Dekho","Machine learning","An educational machine learning project exploring heart disease prediction from health indicators. It is not a clinically validated diagnostic service.",{
      tags:["Python","Machine learning"],features:["Data preprocessing","Exploratory data analysis","Feature selection","Model training and evaluation","Prediction interface"]
    }),
    ...["House Price Prediction","Iris Flower Classification","IPL Prediction"].map(title => project(title.toLowerCase().replaceAll(" ","-"),title,"Machine learning","",{ visible:false, status:"Draft" }))
  ],
  skills: [
    { title:"Frontend",subtitle:"Web interfaces",description:"React, Next.js, TypeScript, JavaScript, Tailwind CSS" },
    { title:"Backend",subtitle:"Application architecture",description:"Node.js, Express.js, MongoDB, APIs, Socket.IO" },
    { title:"Intelligence",subtitle:"Applied machine learning",description:"Python, data preprocessing, model development, evaluation" },
    { title:"Creative development",subtitle:"Spatial interfaces",description:"Three.js, interactive visualization, WebGL" }
  ],
  experience: [
    { title:"Evenjo",subtitle:"Co-founder and Developer",description:"Product development, architecture, and full-stack implementation for an event discovery and community platform.",link:"/work/evenjo" },
    { title:"BeeSkilled LMS",subtitle:"Machine Learning and Artificial Intelligence Intern · Six weeks",description:"Worked on data preprocessing, machine learning model development, evaluation and project implementation." }
  ],
  education:[{title:"Bachelor of Computer Applications",subtitle:"Dr. Harisingh Gour Vishwavidyalaya",description:"Sagar, Madhya Pradesh"}],
  certifications:[], achievements:[], testimonials:[],
  rooms:[
    room("atrium","Home","Explore my work, skills and experience.","/about"),
    room("product","Featured project","I co-founded Evenjo to help people find local events and meet others who share their interests.","/work/evenjo","evenjo",1),
    room("research","Research","A virtual model of an Antarctic research station could help teams monitor conditions remotely.","/work/polar-twin","polar-twin",2),
    room("intelligence","AI projects","See how I use machine learning to answer questions and make predictions.","/lab","campusai",3),
    room("studio","Skills","The tools and languages I use to build apps and train machine learning models.","/skills","",4),
    room("archive","Experience","My work as a startup co-founder, developer and machine learning intern.","/experience","",5),
    room("collaboration","Contact","Have a project in mind or a role to discuss? I’d love to hear from you.","/contact","",6)
  ],
  navigation:[{label:"Work",href:"/work"},{label:"About",href:"/about"},{label:"Experience",href:"/experience"},{label:"Contact",href:"/contact"}],
  sections:["work","about","skills","experience","education","achievements","resume","contact"],
  theme:{background:"#080808",surface:"#111111",text:"#f2f2f2",muted:"#a3a3a3",accent:"#ff5436",font:"Manrope",light:false},
  animations:{enabled:true,duration:500},
  resume:{file:"",description:"Full-stack developer, AI/ML enthusiast and co-founder of Evenjo."},
  seo:{title:"Ankit Kumar | Full-Stack Developer, AI/ML & Co-founder",description:"Explore Ankit Kumar’s interactive digital portfolio featuring software engineering, artificial intelligence, product development and startup projects.",image:"/entrance.webp"}
});
