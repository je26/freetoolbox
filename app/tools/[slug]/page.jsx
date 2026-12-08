import {notFound} from 'next/navigation';
import {tools,base,url,href} from '../../site';
import {Icon} from '../../Icons';
import ToolView from '../ToolView';
export const dynamicParams=false;
export function generateStaticParams(){return tools.map(t=>({slug:t.id}))}
export async function generateMetadata({params}){const {slug}=await params;const x=tools.find(y=>y.id===slug);return x?{title:x.name+' — Free Online Tool',description:x.lead,alternates:{canonical:url+'/tools/'+x.id+'/'},openGraph:{title:x.name+' | FreeToolBox',description:x.lead,url:url+'/tools/'+x.id+'/'}}:{}}
export default async function ToolPage({params}){const {slug}=await params;const t=tools.find(x=>x.id===slug);if(!t) notFound();
return <main className="wrap toolpage" id="main"><a className="backlink" href={base+'/#tools'}><Icon name="back" size={17}/> All tools</a><header className="tool-head"><span className={'toolicon '+t.color}><Icon name={t.icon} size={29}/></span><div><span className="eyebrow">{t.category}</span><h1>{t.name}</h1><p>{t.lead}</p></div></header><div className="tool-area"><ToolView id={slug}/></div><aside className="tool-note"><Icon name="shield"/><div><strong>Private by design</strong><p>{t.inputs}</p></div></aside><div className="related"><h2>More free tools</h2><div>{tools.filter(x=>x.id!==slug).slice(0,3).map(x=><a key={x.id} href={href(x.id)}><Icon name={x.icon} size={18}/>{x.name}</a>)}</div></div></main>}
