import {url} from './site';
export const dynamic='force-static';
export default function robots(){return {rules:{userAgent:'*',allow:'/freetoolbox/'},sitemap:url+'/sitemap.xml'}}
