export const base='/freetoolbox';
export const url='https://je26.github.io/freetoolbox';
export const categories=['All tools','Documents','Media','Developer','Business','Security'];
export const tools=[
 {id:'invoice-generator', name:'Invoice Generator', icon:'invoice', category:'Business', color:'lilac', lead:'Build a professional invoice and download a PDF in seconds.', inputs:'Business details, client details, and line items. Payment and taxes are not processed by this site.'},
 {id:'image-compressor', name:'Image Compressor', icon:'image', category:'Media', color:'rose', lead:'Shrink images for faster uploads without leaving your browser.', inputs:'Choose a local image, adjust quality or dimensions, then download a new copy.'},
 {id:'json-formatter', name:'JSON Formatter', icon:'json', category:'Developer', color:'blue', lead:'Format, validate, or minify JSON with a clear error message.', inputs:'Paste strict JSON. It is parsed locally, not executed.'},
 {id:'qr-code-generator', name:'QR Code Generator', icon:'qr', category:'Developer', color:'mint', lead:'Turn a URL or plain text into a downloadable QR code.', inputs:'Enter a URL or text and download the generated PNG. Test the result with your camera before printing.'},
 {id:'profit-calculator', name:'Profit Calculator', icon:'profit', category:'Business', color:'gold', lead:'See profit, margin, and markup from your costs and revenue.', inputs:'Use the same currency for revenue and costs. Results are estimates, not financial advice.'},
 {id:'subtitle-converter', name:'Subtitle Converter', icon:'sub', category:'Media', color:'blue', lead:'Convert between SRT and WebVTT with your timing intact.', inputs:'Upload or paste an SRT or VTT file. Standard timed captions are supported.'},
 {id:'pdf-merger', name:'PDF Merger', icon:'pdf', category:'Documents', color:'rose', lead:'Put multiple PDFs into one document in the order you choose.', inputs:'Select two or more unencrypted PDFs and arrange them before merging.'},
 {id:'password-generator', name:'Password Generator', icon:'lock', category:'Security', color:'lilac', lead:'Create random passwords with adjustable length and characters.', inputs:'Passwords are generated with browser cryptography. They are not saved by FreeToolBox.'},
];
export const href=(id)=>base+'/tools/'+id+'/';
