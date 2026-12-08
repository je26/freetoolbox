import {tools,url} from './site';
export const dynamic='force-static';
export default function sitemap(){return [{url:url+'/'},...tools.map(t=>({url:url+'/tools/'+t.id+'/'}))]}
