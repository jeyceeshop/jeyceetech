import {renderHome} from '../src/home.js';
import {renderPage} from '../src/pages.js';
import {navigationHtml,footerDirectoryHtml} from '../src/site-layout.js';
import {seoHead,breadcrumbHtml,indexablePaths} from '../src/seo.js';
import {applyContent} from '../src/content.js';
export function renderSite(template,path,snapshot){
 if(snapshot)applyContent(snapshot);
 let html=template.replace('<!--SEO_HEAD-->',()=>seoHead(path)).replace('<!--APP_NAV-->',()=>navigationHtml()).replace('<!--APP_MAIN-->',()=>path==='/'?renderHome():breadcrumbHtml(path)+renderPage(path).html).replace('<!--APP_FOOTER-->',()=>footerDirectoryHtml());
 html=html.replace('<main id="main-content">',`<main id="main-content"${path==='/'?'':' class="inner-page section"'}>`);
 if(!indexablePaths.includes(path))return html;
 return html.replace('</head>','<meta id="published-content" name="jey-cee-render" content="server"></head>');
}
