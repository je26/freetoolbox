'use client';
import dynamic from 'next/dynamic';
const reg={
'invoice-generator':dynamic(()=>import('./files').then(x=>x.InvoiceTool)),
'image-compressor':dynamic(()=>import('./files').then(x=>x.ImageTool)),
'profit-calculator':dynamic(()=>import('./files').then(x=>x.ProfitTool)),
'pdf-merger':dynamic(()=>import('./files').then(x=>x.PdfTool)),
'json-formatter':dynamic(()=>import('./basic').then(x=>x.JsonTool)),
'qr-code-generator':dynamic(()=>import('./basic').then(x=>x.QrTool)),
'subtitle-converter':dynamic(()=>import('./basic').then(x=>x.SubtitleTool)),
'password-generator':dynamic(()=>import('./basic').then(x=>x.PasswordTool)),
};
export default function ToolView({id}){const Tool=reg[id];return Tool?<Tool/>:null}
