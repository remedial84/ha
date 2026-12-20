function t(t,e,i,n){var s,r=arguments.length,o=r<3?e:null===n?n=Object.getOwnPropertyDescriptor(e,i):n;if("object"==typeof Reflect&&"function"==typeof Reflect.decorate)o=Reflect.decorate(t,e,i,n);else for(var a=t.length-1;a>=0;a--)(s=t[a])&&(o=(r<3?s(o):r>3?s(e,i,o):s(e,i))||o);return r>3&&o&&Object.defineProperty(e,i,o),o}"function"==typeof SuppressedError&&SuppressedError;
/**
 * @license
 * Copyright 2019 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const e=window,i=e.ShadowRoot&&(void 0===e.ShadyCSS||e.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,n=Symbol(),s=new WeakMap;let r=class{constructor(t,e,i){if(this._$cssResult$=!0,i!==n)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=t,this.t=e}get styleSheet(){let t=this.o;const e=this.t;if(i&&void 0===t){const i=void 0!==e&&1===e.length;i&&(t=s.get(e)),void 0===t&&((this.o=t=new CSSStyleSheet).replaceSync(this.cssText),i&&s.set(e,t))}return t}toString(){return this.cssText}};const o=(t,...e)=>{const i=1===t.length?t[0]:e.reduce((e,i,n)=>e+(t=>{if(!0===t._$cssResult$)return t.cssText;if("number"==typeof t)return t;throw Error("Value passed to 'css' function must be a 'css' function result: "+t+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(i)+t[n+1],t[0]);return new r(i,t,n)},a=i?t=>t:t=>t instanceof CSSStyleSheet?(t=>{let e="";for(const i of t.cssRules)e+=i.cssText;return(t=>new r("string"==typeof t?t:t+"",void 0,n))(e)})(t):t;
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */var l;const c=window,h=c.trustedTypes,d=h?h.emptyScript:"",u=c.reactiveElementPolyfillSupport,p={toAttribute(t,e){switch(e){case Boolean:t=t?d:null;break;case Object:case Array:t=null==t?t:JSON.stringify(t)}return t},fromAttribute(t,e){let i=t;switch(e){case Boolean:i=null!==t;break;case Number:i=null===t?null:Number(t);break;case Object:case Array:try{i=JSON.parse(t)}catch(t){i=null}}return i}},m=(t,e)=>e!==t&&(e==e||t==t),g={attribute:!0,type:String,converter:p,reflect:!1,hasChanged:m},f="finalized";let _=class extends HTMLElement{constructor(){super(),this._$Ei=new Map,this.isUpdatePending=!1,this.hasUpdated=!1,this._$El=null,this._$Eu()}static addInitializer(t){var e;this.finalize(),(null!==(e=this.h)&&void 0!==e?e:this.h=[]).push(t)}static get observedAttributes(){this.finalize();const t=[];return this.elementProperties.forEach((e,i)=>{const n=this._$Ep(i,e);void 0!==n&&(this._$Ev.set(n,i),t.push(n))}),t}static createProperty(t,e=g){if(e.state&&(e.attribute=!1),this.finalize(),this.elementProperties.set(t,e),!e.noAccessor&&!this.prototype.hasOwnProperty(t)){const i="symbol"==typeof t?Symbol():"__"+t,n=this.getPropertyDescriptor(t,i,e);void 0!==n&&Object.defineProperty(this.prototype,t,n)}}static getPropertyDescriptor(t,e,i){return{get(){return this[e]},set(n){const s=this[t];this[e]=n,this.requestUpdate(t,s,i)},configurable:!0,enumerable:!0}}static getPropertyOptions(t){return this.elementProperties.get(t)||g}static finalize(){if(this.hasOwnProperty(f))return!1;this[f]=!0;const t=Object.getPrototypeOf(this);if(t.finalize(),void 0!==t.h&&(this.h=[...t.h]),this.elementProperties=new Map(t.elementProperties),this._$Ev=new Map,this.hasOwnProperty("properties")){const t=this.properties,e=[...Object.getOwnPropertyNames(t),...Object.getOwnPropertySymbols(t)];for(const i of e)this.createProperty(i,t[i])}return this.elementStyles=this.finalizeStyles(this.styles),!0}static finalizeStyles(t){const e=[];if(Array.isArray(t)){const i=new Set(t.flat(1/0).reverse());for(const t of i)e.unshift(a(t))}else void 0!==t&&e.push(a(t));return e}static _$Ep(t,e){const i=e.attribute;return!1===i?void 0:"string"==typeof i?i:"string"==typeof t?t.toLowerCase():void 0}_$Eu(){var t;this._$E_=new Promise(t=>this.enableUpdating=t),this._$AL=new Map,this._$Eg(),this.requestUpdate(),null===(t=this.constructor.h)||void 0===t||t.forEach(t=>t(this))}addController(t){var e,i;(null!==(e=this._$ES)&&void 0!==e?e:this._$ES=[]).push(t),void 0!==this.renderRoot&&this.isConnected&&(null===(i=t.hostConnected)||void 0===i||i.call(t))}removeController(t){var e;null===(e=this._$ES)||void 0===e||e.splice(this._$ES.indexOf(t)>>>0,1)}_$Eg(){this.constructor.elementProperties.forEach((t,e)=>{this.hasOwnProperty(e)&&(this._$Ei.set(e,this[e]),delete this[e])})}createRenderRoot(){var t;const n=null!==(t=this.shadowRoot)&&void 0!==t?t:this.attachShadow(this.constructor.shadowRootOptions);return((t,n)=>{i?t.adoptedStyleSheets=n.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet):n.forEach(i=>{const n=document.createElement("style"),s=e.litNonce;void 0!==s&&n.setAttribute("nonce",s),n.textContent=i.cssText,t.appendChild(n)})})(n,this.constructor.elementStyles),n}connectedCallback(){var t;void 0===this.renderRoot&&(this.renderRoot=this.createRenderRoot()),this.enableUpdating(!0),null===(t=this._$ES)||void 0===t||t.forEach(t=>{var e;return null===(e=t.hostConnected)||void 0===e?void 0:e.call(t)})}enableUpdating(t){}disconnectedCallback(){var t;null===(t=this._$ES)||void 0===t||t.forEach(t=>{var e;return null===(e=t.hostDisconnected)||void 0===e?void 0:e.call(t)})}attributeChangedCallback(t,e,i){this._$AK(t,i)}_$EO(t,e,i=g){var n;const s=this.constructor._$Ep(t,i);if(void 0!==s&&!0===i.reflect){const r=(void 0!==(null===(n=i.converter)||void 0===n?void 0:n.toAttribute)?i.converter:p).toAttribute(e,i.type);this._$El=t,null==r?this.removeAttribute(s):this.setAttribute(s,r),this._$El=null}}_$AK(t,e){var i;const n=this.constructor,s=n._$Ev.get(t);if(void 0!==s&&this._$El!==s){const t=n.getPropertyOptions(s),r="function"==typeof t.converter?{fromAttribute:t.converter}:void 0!==(null===(i=t.converter)||void 0===i?void 0:i.fromAttribute)?t.converter:p;this._$El=s,this[s]=r.fromAttribute(e,t.type),this._$El=null}}requestUpdate(t,e,i){let n=!0;void 0!==t&&(((i=i||this.constructor.getPropertyOptions(t)).hasChanged||m)(this[t],e)?(this._$AL.has(t)||this._$AL.set(t,e),!0===i.reflect&&this._$El!==t&&(void 0===this._$EC&&(this._$EC=new Map),this._$EC.set(t,i))):n=!1),!this.isUpdatePending&&n&&(this._$E_=this._$Ej())}async _$Ej(){this.isUpdatePending=!0;try{await this._$E_}catch(t){Promise.reject(t)}const t=this.scheduleUpdate();return null!=t&&await t,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){var t;if(!this.isUpdatePending)return;this.hasUpdated,this._$Ei&&(this._$Ei.forEach((t,e)=>this[e]=t),this._$Ei=void 0);let e=!1;const i=this._$AL;try{e=this.shouldUpdate(i),e?(this.willUpdate(i),null===(t=this._$ES)||void 0===t||t.forEach(t=>{var e;return null===(e=t.hostUpdate)||void 0===e?void 0:e.call(t)}),this.update(i)):this._$Ek()}catch(t){throw e=!1,this._$Ek(),t}e&&this._$AE(i)}willUpdate(t){}_$AE(t){var e;null===(e=this._$ES)||void 0===e||e.forEach(t=>{var e;return null===(e=t.hostUpdated)||void 0===e?void 0:e.call(t)}),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(t)),this.updated(t)}_$Ek(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$E_}shouldUpdate(t){return!0}update(t){void 0!==this._$EC&&(this._$EC.forEach((t,e)=>this._$EO(e,this[e],t)),this._$EC=void 0),this._$Ek()}updated(t){}firstUpdated(t){}};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
var v;_[f]=!0,_.elementProperties=new Map,_.elementStyles=[],_.shadowRootOptions={mode:"open"},null==u||u({ReactiveElement:_}),(null!==(l=c.reactiveElementVersions)&&void 0!==l?l:c.reactiveElementVersions=[]).push("1.6.3");const y=window,b=y.trustedTypes,$=b?b.createPolicy("lit-html",{createHTML:t=>t}):void 0,w="$lit$",x=`lit$${(Math.random()+"").slice(9)}$`,S="?"+x,A=`<${S}>`,C=document,E=()=>C.createComment(""),k=t=>null===t||"object"!=typeof t&&"function"!=typeof t,M=Array.isArray,O="[ \t\n\f\r]",D=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,N=/-->/g,H=/>/g,T=RegExp(`>|${O}(?:([^\\s"'>=/]+)(${O}*=${O}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`,"g"),R=/'/g,j=/"/g,P=/^(?:script|style|textarea|title)$/i,L=(t=>(e,...i)=>({_$litType$:t,strings:e,values:i}))(1),I=Symbol.for("lit-noChange"),U=Symbol.for("lit-nothing"),W=new WeakMap,z=C.createTreeWalker(C,129,null,!1);function Y(t,e){if(!Array.isArray(t)||!t.hasOwnProperty("raw"))throw Error("invalid template strings array");return void 0!==$?$.createHTML(e):e}const B=(t,e)=>{const i=t.length-1,n=[];let s,r=2===e?"<svg>":"",o=D;for(let e=0;e<i;e++){const i=t[e];let a,l,c=-1,h=0;for(;h<i.length&&(o.lastIndex=h,l=o.exec(i),null!==l);)h=o.lastIndex,o===D?"!--"===l[1]?o=N:void 0!==l[1]?o=H:void 0!==l[2]?(P.test(l[2])&&(s=RegExp("</"+l[2],"g")),o=T):void 0!==l[3]&&(o=T):o===T?">"===l[0]?(o=null!=s?s:D,c=-1):void 0===l[1]?c=-2:(c=o.lastIndex-l[2].length,a=l[1],o=void 0===l[3]?T:'"'===l[3]?j:R):o===j||o===R?o=T:o===N||o===H?o=D:(o=T,s=void 0);const d=o===T&&t[e+1].startsWith("/>")?" ":"";r+=o===D?i+A:c>=0?(n.push(a),i.slice(0,c)+w+i.slice(c)+x+d):i+x+(-2===c?(n.push(void 0),e):d)}return[Y(t,r+(t[i]||"<?>")+(2===e?"</svg>":"")),n]};class q{constructor({strings:t,_$litType$:e},i){let n;this.parts=[];let s=0,r=0;const o=t.length-1,a=this.parts,[l,c]=B(t,e);if(this.el=q.createElement(l,i),z.currentNode=this.el.content,2===e){const t=this.el.content,e=t.firstChild;e.remove(),t.append(...e.childNodes)}for(;null!==(n=z.nextNode())&&a.length<o;){if(1===n.nodeType){if(n.hasAttributes()){const t=[];for(const e of n.getAttributeNames())if(e.endsWith(w)||e.startsWith(x)){const i=c[r++];if(t.push(e),void 0!==i){const t=n.getAttribute(i.toLowerCase()+w).split(x),e=/([.?@])?(.*)/.exec(i);a.push({type:1,index:s,name:e[2],strings:t,ctor:"."===e[1]?K:"?"===e[1]?G:"@"===e[1]?X:J})}else a.push({type:6,index:s})}for(const e of t)n.removeAttribute(e)}if(P.test(n.tagName)){const t=n.textContent.split(x),e=t.length-1;if(e>0){n.textContent=b?b.emptyScript:"";for(let i=0;i<e;i++)n.append(t[i],E()),z.nextNode(),a.push({type:2,index:++s});n.append(t[e],E())}}}else if(8===n.nodeType)if(n.data===S)a.push({type:2,index:s});else{let t=-1;for(;-1!==(t=n.data.indexOf(x,t+1));)a.push({type:7,index:s}),t+=x.length-1}s++}}static createElement(t,e){const i=C.createElement("template");return i.innerHTML=t,i}}function F(t,e,i=t,n){var s,r,o,a;if(e===I)return e;let l=void 0!==n?null===(s=i._$Co)||void 0===s?void 0:s[n]:i._$Cl;const c=k(e)?void 0:e._$litDirective$;return(null==l?void 0:l.constructor)!==c&&(null===(r=null==l?void 0:l._$AO)||void 0===r||r.call(l,!1),void 0===c?l=void 0:(l=new c(t),l._$AT(t,i,n)),void 0!==n?(null!==(o=(a=i)._$Co)&&void 0!==o?o:a._$Co=[])[n]=l:i._$Cl=l),void 0!==l&&(e=F(t,l._$AS(t,e.values),l,n)),e}class Z{constructor(t,e){this._$AV=[],this._$AN=void 0,this._$AD=t,this._$AM=e}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(t){var e;const{el:{content:i},parts:n}=this._$AD,s=(null!==(e=null==t?void 0:t.creationScope)&&void 0!==e?e:C).importNode(i,!0);z.currentNode=s;let r=z.nextNode(),o=0,a=0,l=n[0];for(;void 0!==l;){if(o===l.index){let e;2===l.type?e=new V(r,r.nextSibling,this,t):1===l.type?e=new l.ctor(r,l.name,l.strings,this,t):6===l.type&&(e=new tt(r,this,t)),this._$AV.push(e),l=n[++a]}o!==(null==l?void 0:l.index)&&(r=z.nextNode(),o++)}return z.currentNode=C,s}v(t){let e=0;for(const i of this._$AV)void 0!==i&&(void 0!==i.strings?(i._$AI(t,i,e),e+=i.strings.length-2):i._$AI(t[e])),e++}}class V{constructor(t,e,i,n){var s;this.type=2,this._$AH=U,this._$AN=void 0,this._$AA=t,this._$AB=e,this._$AM=i,this.options=n,this._$Cp=null===(s=null==n?void 0:n.isConnected)||void 0===s||s}get _$AU(){var t,e;return null!==(e=null===(t=this._$AM)||void 0===t?void 0:t._$AU)&&void 0!==e?e:this._$Cp}get parentNode(){let t=this._$AA.parentNode;const e=this._$AM;return void 0!==e&&11===(null==t?void 0:t.nodeType)&&(t=e.parentNode),t}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(t,e=this){t=F(this,t,e),k(t)?t===U||null==t||""===t?(this._$AH!==U&&this._$AR(),this._$AH=U):t!==this._$AH&&t!==I&&this._(t):void 0!==t._$litType$?this.g(t):void 0!==t.nodeType?this.$(t):(t=>M(t)||"function"==typeof(null==t?void 0:t[Symbol.iterator]))(t)?this.T(t):this._(t)}k(t){return this._$AA.parentNode.insertBefore(t,this._$AB)}$(t){this._$AH!==t&&(this._$AR(),this._$AH=this.k(t))}_(t){this._$AH!==U&&k(this._$AH)?this._$AA.nextSibling.data=t:this.$(C.createTextNode(t)),this._$AH=t}g(t){var e;const{values:i,_$litType$:n}=t,s="number"==typeof n?this._$AC(t):(void 0===n.el&&(n.el=q.createElement(Y(n.h,n.h[0]),this.options)),n);if((null===(e=this._$AH)||void 0===e?void 0:e._$AD)===s)this._$AH.v(i);else{const t=new Z(s,this),e=t.u(this.options);t.v(i),this.$(e),this._$AH=t}}_$AC(t){let e=W.get(t.strings);return void 0===e&&W.set(t.strings,e=new q(t)),e}T(t){M(this._$AH)||(this._$AH=[],this._$AR());const e=this._$AH;let i,n=0;for(const s of t)n===e.length?e.push(i=new V(this.k(E()),this.k(E()),this,this.options)):i=e[n],i._$AI(s),n++;n<e.length&&(this._$AR(i&&i._$AB.nextSibling,n),e.length=n)}_$AR(t=this._$AA.nextSibling,e){var i;for(null===(i=this._$AP)||void 0===i||i.call(this,!1,!0,e);t&&t!==this._$AB;){const e=t.nextSibling;t.remove(),t=e}}setConnected(t){var e;void 0===this._$AM&&(this._$Cp=t,null===(e=this._$AP)||void 0===e||e.call(this,t))}}let J=class{constructor(t,e,i,n,s){this.type=1,this._$AH=U,this._$AN=void 0,this.element=t,this.name=e,this._$AM=n,this.options=s,i.length>2||""!==i[0]||""!==i[1]?(this._$AH=Array(i.length-1).fill(new String),this.strings=i):this._$AH=U}get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}_$AI(t,e=this,i,n){const s=this.strings;let r=!1;if(void 0===s)t=F(this,t,e,0),r=!k(t)||t!==this._$AH&&t!==I,r&&(this._$AH=t);else{const n=t;let o,a;for(t=s[0],o=0;o<s.length-1;o++)a=F(this,n[i+o],e,o),a===I&&(a=this._$AH[o]),r||(r=!k(a)||a!==this._$AH[o]),a===U?t=U:t!==U&&(t+=(null!=a?a:"")+s[o+1]),this._$AH[o]=a}r&&!n&&this.j(t)}j(t){t===U?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,null!=t?t:"")}};class K extends J{constructor(){super(...arguments),this.type=3}j(t){this.element[this.name]=t===U?void 0:t}}const Q=b?b.emptyScript:"";class G extends J{constructor(){super(...arguments),this.type=4}j(t){t&&t!==U?this.element.setAttribute(this.name,Q):this.element.removeAttribute(this.name)}}let X=class extends J{constructor(t,e,i,n,s){super(t,e,i,n,s),this.type=5}_$AI(t,e=this){var i;if((t=null!==(i=F(this,t,e,0))&&void 0!==i?i:U)===I)return;const n=this._$AH,s=t===U&&n!==U||t.capture!==n.capture||t.once!==n.once||t.passive!==n.passive,r=t!==U&&(n===U||s);s&&this.element.removeEventListener(this.name,this,n),r&&this.element.addEventListener(this.name,this,t),this._$AH=t}handleEvent(t){var e,i;"function"==typeof this._$AH?this._$AH.call(null!==(i=null===(e=this.options)||void 0===e?void 0:e.host)&&void 0!==i?i:this.element,t):this._$AH.handleEvent(t)}};class tt{constructor(t,e,i){this.element=t,this.type=6,this._$AN=void 0,this._$AM=e,this.options=i}get _$AU(){return this._$AM._$AU}_$AI(t){F(this,t)}}const et={I:V},it=y.litHtmlPolyfillSupport;null==it||it(q,V),(null!==(v=y.litHtmlVersions)&&void 0!==v?v:y.litHtmlVersions=[]).push("2.8.0");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
var nt,st;let rt=class extends _{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){var t,e;const i=super.createRenderRoot();return null!==(t=(e=this.renderOptions).renderBefore)&&void 0!==t||(e.renderBefore=i.firstChild),i}update(t){const e=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(t),this._$Do=((t,e,i)=>{var n,s;const r=null!==(n=null==i?void 0:i.renderBefore)&&void 0!==n?n:e;let o=r._$litPart$;if(void 0===o){const t=null!==(s=null==i?void 0:i.renderBefore)&&void 0!==s?s:null;r._$litPart$=o=new V(e.insertBefore(E(),t),t,void 0,null!=i?i:{})}return o._$AI(t),o})(e,this.renderRoot,this.renderOptions)}connectedCallback(){var t;super.connectedCallback(),null===(t=this._$Do)||void 0===t||t.setConnected(!0)}disconnectedCallback(){var t;super.disconnectedCallback(),null===(t=this._$Do)||void 0===t||t.setConnected(!1)}render(){return I}};rt.finalized=!0,rt._$litElement$=!0,null===(nt=globalThis.litElementHydrateSupport)||void 0===nt||nt.call(globalThis,{LitElement:rt});const ot=globalThis.litElementPolyfillSupport;null==ot||ot({LitElement:rt}),(null!==(st=globalThis.litElementVersions)&&void 0!==st?st:globalThis.litElementVersions=[]).push("3.3.3");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const at=t=>e=>"function"==typeof e?((t,e)=>(customElements.define(t,e),e))(t,e):((t,e)=>{const{kind:i,elements:n}=e;return{kind:i,elements:n,finisher(e){customElements.define(t,e)}}})(t,e),lt=(t,e)=>"method"===e.kind&&e.descriptor&&!("value"in e.descriptor)?{...e,finisher(i){i.createProperty(e.key,t)}}:{kind:"field",key:Symbol(),placement:"own",descriptor:{},originalKey:e.key,initializer(){"function"==typeof e.initializer&&(this[e.key]=e.initializer.call(this))},finisher(i){i.createProperty(e.key,t)}};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */function ct(t){return(e,i)=>void 0!==i?((t,e,i)=>{e.constructor.createProperty(i,t)})(t,e,i):lt(t,e)}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */function ht(t){return ct({...t,state:!0})}
/**
 * @license
 * Copyright 2021 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */var dt;null===(dt=window.HTMLSlotElement)||void 0===dt||dt.prototype.assignedElements;
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const ut=1,pt=2,mt=t=>(...e)=>({_$litDirective$:t,values:e});let gt=class{constructor(t){}get _$AU(){return this._$AM._$AU}_$AT(t,e,i){this._$Ct=t,this._$AM=e,this._$Ci=i}_$AS(t,e){return this.update(t,e)}update(t,e){return this.render(...e)}};
/**
 * @license
 * Copyright 2018 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */const ft="important",_t=" !"+ft,vt=mt(class extends gt{constructor(t){var e;if(super(t),t.type!==ut||"style"!==t.name||(null===(e=t.strings)||void 0===e?void 0:e.length)>2)throw Error("The `styleMap` directive must be used in the `style` attribute and must be the only part in the attribute.")}render(t){return Object.keys(t).reduce((e,i)=>{const n=t[i];return null==n?e:e+`${i=i.includes("-")?i:i.replace(/(?:^(webkit|moz|ms|o)|)(?=[A-Z])/g,"-$&").toLowerCase()}:${n};`},"")}update(t,[e]){const{style:i}=t.element;if(void 0===this.ht){this.ht=new Set;for(const t in e)this.ht.add(t);return this.render(e)}this.ht.forEach(t=>{null==e[t]&&(this.ht.delete(t),t.includes("-")?i.removeProperty(t):i[t]="")});for(const t in e){const n=e[t];if(null!=n){this.ht.add(t);const e="string"==typeof n&&n.endsWith(_t);t.includes("-")||e?i.setProperty(t,e?n.slice(0,-11):n,e?ft:""):i[t]=n}}return I}});var yt=/d{1,4}|M{1,4}|YY(?:YY)?|S{1,3}|Do|ZZ|Z|([HhMsDm])\1?|[aA]|"[^"]*"|'[^']*'/g,bt="\\d\\d?",$t="\\d\\d",wt="[^\\s]+",xt=/\[([^]*?)\]/gm;function St(t,e){for(var i=[],n=0,s=t.length;n<s;n++)i.push(t[n].substr(0,e));return i}var At=function(t){return function(e,i){var n=i[t].map(function(t){return t.toLowerCase()}),s=n.indexOf(e.toLowerCase());return s>-1?s:null}};function Ct(t){for(var e=[],i=1;i<arguments.length;i++)e[i-1]=arguments[i];for(var n=0,s=e;n<s.length;n++){var r=s[n];for(var o in r)t[o]=r[o]}return t}var Et=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"],kt=["January","February","March","April","May","June","July","August","September","October","November","December"],Mt=St(kt,3),Ot={dayNamesShort:St(Et,3),dayNames:Et,monthNamesShort:Mt,monthNames:kt,amPm:["am","pm"],DoFn:function(t){return t+["th","st","nd","rd"][t%10>3?0:(t-t%10!=10?1:0)*t%10]}},Dt=Ct({},Ot),Nt=function(t,e){for(void 0===e&&(e=2),t=String(t);t.length<e;)t="0"+t;return t},Ht={D:function(t){return String(t.getDate())},DD:function(t){return Nt(t.getDate())},Do:function(t,e){return e.DoFn(t.getDate())},d:function(t){return String(t.getDay())},dd:function(t){return Nt(t.getDay())},ddd:function(t,e){return e.dayNamesShort[t.getDay()]},dddd:function(t,e){return e.dayNames[t.getDay()]},M:function(t){return String(t.getMonth()+1)},MM:function(t){return Nt(t.getMonth()+1)},MMM:function(t,e){return e.monthNamesShort[t.getMonth()]},MMMM:function(t,e){return e.monthNames[t.getMonth()]},YY:function(t){return Nt(String(t.getFullYear()),4).substr(2)},YYYY:function(t){return Nt(t.getFullYear(),4)},h:function(t){return String(t.getHours()%12||12)},hh:function(t){return Nt(t.getHours()%12||12)},H:function(t){return String(t.getHours())},HH:function(t){return Nt(t.getHours())},m:function(t){return String(t.getMinutes())},mm:function(t){return Nt(t.getMinutes())},s:function(t){return String(t.getSeconds())},ss:function(t){return Nt(t.getSeconds())},S:function(t){return String(Math.round(t.getMilliseconds()/100))},SS:function(t){return Nt(Math.round(t.getMilliseconds()/10),2)},SSS:function(t){return Nt(t.getMilliseconds(),3)},a:function(t,e){return t.getHours()<12?e.amPm[0]:e.amPm[1]},A:function(t,e){return t.getHours()<12?e.amPm[0].toUpperCase():e.amPm[1].toUpperCase()},ZZ:function(t){var e=t.getTimezoneOffset();return(e>0?"-":"+")+Nt(100*Math.floor(Math.abs(e)/60)+Math.abs(e)%60,4)},Z:function(t){var e=t.getTimezoneOffset();return(e>0?"-":"+")+Nt(Math.floor(Math.abs(e)/60),2)+":"+Nt(Math.abs(e)%60,2)}},Tt=function(t){return+t-1},Rt=[null,bt],jt=[null,wt],Pt=["isPm",wt,function(t,e){var i=t.toLowerCase();return i===e.amPm[0]?0:i===e.amPm[1]?1:null}],Lt=["timezoneOffset","[^\\s]*?[\\+\\-]\\d\\d:?\\d\\d|[^\\s]*?Z?",function(t){var e=(t+"").match(/([+-]|\d\d)/gi);if(e){var i=60*+e[1]+parseInt(e[2],10);return"+"===e[0]?i:-i}return 0}],It=(At("monthNamesShort"),At("monthNames"),{default:"ddd MMM DD YYYY HH:mm:ss",shortDate:"M/D/YY",mediumDate:"MMM D, YYYY",longDate:"MMMM D, YYYY",fullDate:"dddd, MMMM D, YYYY",isoDate:"YYYY-MM-DD",isoDateTime:"YYYY-MM-DDTHH:mm:ssZ",shortTime:"HH:mm",mediumTime:"HH:mm:ss",longTime:"HH:mm:ss.SSS"});var Ut=function(t,e,i){if(void 0===e&&(e=It.default),void 0===i&&(i={}),"number"==typeof t&&(t=new Date(t)),"[object Date]"!==Object.prototype.toString.call(t)||isNaN(t.getTime()))throw new Error("Invalid Date pass to format");var n=[];e=(e=It[e]||e).replace(xt,function(t,e){return n.push(e),"@@@"});var s=Ct(Ct({},Dt),i);return(e=e.replace(yt,function(e){return Ht[e](t,s)})).replace(/@@@/g,function(){return n.shift()})};var Wt,zt,Yt=function(){try{(new Date).toLocaleDateString("i")}catch(t){return"RangeError"===t.name}return!1}()?function(t,e){return t.toLocaleDateString(e.language,{year:"numeric",month:"long",day:"numeric"})}:function(t){return Ut(t,"mediumDate")},Bt=function(){try{(new Date).toLocaleString("i")}catch(t){return"RangeError"===t.name}return!1}()?function(t,e){return t.toLocaleString(e.language,{year:"numeric",month:"long",day:"numeric",hour:"numeric",minute:"2-digit"})}:function(t){return Ut(t,"haDateTime")},qt=function(){try{(new Date).toLocaleTimeString("i")}catch(t){return"RangeError"===t.name}return!1}()?function(t,e){return t.toLocaleTimeString(e.language,{hour:"numeric",minute:"2-digit"})}:function(t){return Ut(t,"shortTime")};function Ft(t){var e=t.locale.language||"en";return t.translationMetadata.translations[e]&&t.translationMetadata.translations[e].isRTL||!1}!function(t){t.language="language",t.system="system",t.comma_decimal="comma_decimal",t.decimal_comma="decimal_comma",t.space_comma="space_comma",t.none="none"}(Wt||(Wt={})),function(t){t.language="language",t.system="system",t.am_pm="12",t.twenty_four="24"}(zt||(zt={}));var Zt=function(t,e,i){var n;switch(null==e?void 0:e.number_format){case Wt.comma_decimal:n=["en-US","en"];break;case Wt.decimal_comma:n=["de","es","it"];break;case Wt.space_comma:n=["fr","sv","cs"];break;case Wt.system:n=void 0;break;default:n=null==e?void 0:e.language}if(Number.isNaN=Number.isNaN||function t(e){return"number"==typeof e&&t(e)},!Number.isNaN(Number(t))&&Intl&&(null==e?void 0:e.number_format)!==Wt.none)try{return new Intl.NumberFormat(n,Vt(t,i)).format(Number(t))}catch(e){return console.error(e),new Intl.NumberFormat(void 0,Vt(t)).format(Number(t))}return t?t.toString():""},Vt=function(t,e){var i={};if("string"!=typeof t)return i;var n=t.indexOf(".")>-1?t.split(".")[1].length:0;return i.minimumFractionDigits=n,i.maximumFractionDigits=n,i};var Jt=function(t,e,i,n){n=n||{},i=null==i?{}:i;var s=new Event(e,{bubbles:void 0===n.bubbles||n.bubbles,cancelable:Boolean(n.cancelable),composed:void 0===n.composed||n.composed});return s.detail=i,t.dispatchEvent(s),s};function Kt(t){return void 0!==t&&"none"!==t.action}function Qt(t){return Date.now()+t}function Gt(t){const e=Number(null!=t?t:NaN);if(!Number.isNaN(e))return 1e3*e;const i=String(t).replace(/^(\d{4}-\d\d-\d\d) /,"$1T");if("T"!=i[10]||19!=i.length&&26!=i.length)return Date.parse(i);const n=(t,e)=>+i.slice(t,e);return new Date(n(0,4),n(5,7)-1,n(8,10),n(11,13),n(14,16)).getTime()+1e3*n(17)}function Xt(t,e){try{const i=function(t){var e=t.split(":").map(Number);return 3600*e[0]+60*e[1]+e[2]}(t);if(isNaN(i))throw new Error(`Error parsing ${e} ${t}: check it matches the format 0:10:00`);return i}catch(i){throw new Error(`Could not convert ${e}: ${t} is not of format 0:10:00. If you are passing in a number, specify the units property.`)}}function te(t,e,i){const n=oe(t,i,e.duration);if(n)return n;const s=re(t,i,e.start_time),r=re(t,i,e.end_time);if(s&&r)return(Gt(r)-Gt(s))/1e3;if(!i)throw new Error("If there is neither a duration nor start and end times, an entity is required.");if(r)return(Gt(r)-Date.parse(i.last_changed))/1e3;const o=oe(t,i,e.remain_time);return o?function(t,e,i,n,s){const r="entity"in i?t.states[i.entity]:e;return Math.round((Date.parse(r.last_updated)-n)/1e3)+s}(t,i,e.remain_time,Gt(s||i.last_changed),o):null}const ee=(t,e,i,n)=>{const s=i&&Date.parse(i.last_changed);if(null==i?void 0:i.attributes.remaining){let t=Xt(i.attributes.remaining,"remaining");return ne(i,e.active_state,e)&&(t=Math.max(t-(Qt(n)-s)/1e3,0)),t}const r=re(t,i,e.end_time);if(r)return(Gt(r)-Qt(n))/1e3;const o=re(t,i,e.start_time),a=oe(t,i,e.duration);if(o&&a)return(Gt(o)-Qt(n))/1e3+a;const l=oe(t,i,e.remain_time);if(null!=l)return l;if(!s)throw new Error("If you don't pass an entity, you must specify 2 time/duration properties");return a?(s-Qt(n))/1e3+a:void 0},ie=(t,e,i,n)=>{const s=ee(t,e,i,n),r=te(t,e,i);if(r&&s)return(r-Math.floor(s))/r*100},ne=(t,e,i)=>{if(!t)return!1;const n=i.state_attribute?t.attributes[i.state_attribute]:t.state;return"string"==typeof e?n===e:e.includes(n)};function se(t){return"unavailable"==t||"unknown"==t?null:t}const re=(t,e,i)=>{var n;if(!i)throw new Error("One of duration, remain_time, start_time, or end_time was not fully specified. Make sure you set entity, fixed, or attribute");if("fixed"in i)return i.fixed;if("script"in i){const e=null===(n=t.states[i.script].attributes.last_action)||void 0===n?void 0:n.match(/[\d:]+$/);return e?e[0]:void 0}return"entity"in i?"attribute"in i?t.states[i.entity].attributes[i.attribute]:se(t.states[i.entity].state):e?"state"in i?se(e.state):e.attributes[i.attribute]:void 0},oe=(t,e,i)=>{const n=re(t,e,i);if(!n)return n;if("hours"===i.units||"minutes"===i.units||"seconds"===i.units){const t=parseFloat(n);if(isNaN(t))throw new Error(`Expected duration ${n} to be a number since units is ${i.units}`);if("hours"==i.units)return 3600*t;if("minutes"==i.units)return 60*t;if("seconds"==i.units)return 1*t}return Xt(n,"duration")};function ae(t,e,i){const n=t.states[e.entity],s=re(t,n,e.end_time);if(function(t,e,i){const n=oe(t,i,e.duration),s=oe(t,i,e.remain_time),r=re(t,i,e.start_time),o=re(t,i,e.end_time);return!n&&!o||!n&&!r||!n&&!s||!o&&!r&&!s}(t,e,n)&&!s)return;const r=le(t,e,i);if("pause"===r||"waiting"===r)return;const o=te(t,e,n),a=ee(t,e,n,i);return o&&a&&a>=0&&a<=o+.5?"active":void 0}function le(t,e,i){var n,s;if(null===(n=e.state)||void 0===n?void 0:n.fixed)return null===(s=e.state)||void 0===s?void 0:s.fixed.replace("paused","pause");const r=t.states[e.entity];return ne(r,e.active_state,e)&&(ee(t,e,r,i)||0)>0?"active":ne(r,e.pause_state,e)?"pause":ne(r,e.waiting_state,e)?"waiting":"idle"}function ce(t,e){return["formatEntityName","entities","devices","areas","floors"].some(i=>t[i]!==e[i])}function he(t,e,i){return"string"==typeof i?i:e?function(t){var e,i;if("function"!=typeof(null==t?void 0:t.formatEntityName))return!1;const[n,s]=(null!==(i=null===(e=t.config)||void 0===e?void 0:e.version)&&void 0!==i?i:"").split(".").map(Number);return n>2026||2026===n&&s>=4}(t)?t.formatEntityName(e,i):void 0===e.attributes.friendly_name?(n=e.entity_id,n.substring(n.indexOf(".")+1)).replace(/_/g," "):e.attributes.friendly_name||"":"";var n}function de(){return document.querySelector("hc-main")?document.querySelector("hc-main").hass:document.querySelector("home-assistant")?document.querySelector("home-assistant").hass:void 0}function ue(t,e,i=null){if((t=new Event(t,{bubbles:!0,cancelable:!1,composed:!0})).detail=e||{},i)i.dispatchEvent(t);else{var n=function(){var t=document.querySelector("hc-main");return t?(t=(t=(t=t&&t.shadowRoot)&&t.querySelector("hc-lovelace"))&&t.shadowRoot)&&t.querySelector("hui-view")||t.querySelector("hui-panel-view"):(t=(t=(t=(t=(t=(t=(t=(t=(t=(t=(t=(t=document.querySelector("home-assistant"))&&t.shadowRoot)&&t.querySelector("home-assistant-main"))&&t.shadowRoot)&&t.querySelector("app-drawer-layout partial-panel-resolver"))&&t.shadowRoot||t)&&t.querySelector("ha-panel-lovelace"))&&t.shadowRoot)&&t.querySelector("hui-root"))&&t.shadowRoot)&&t.querySelector("ha-app-layout"))&&t.querySelector("#view"))&&t.firstElementChild}();n&&n.dispatchEvent(t)}}const pe="custom:";let me=window.cardHelpers;const ge=new Promise(async(t,e)=>{me&&t();const i=async()=>{me=await window.loadCardHelpers(),window.cardHelpers=me,t()};window.loadCardHelpers?i():window.addEventListener("load",async()=>{!async function(){if(customElements.get("hui-view"))return!0;await customElements.whenDefined("partial-panel-resolver");const t=document.createElement("partial-panel-resolver");if(t.hass={panels:[{url_path:"tmp",component_name:"lovelace"}]},t._updateRoutes(),await t.routerOptions.routes.tmp.load(),!customElements.get("ha-panel-lovelace"))return!1;const e=document.createElement("ha-panel-lovelace");e.hass=de(),void 0===e.hass&&(await new Promise(t=>{window.addEventListener("connection-status",e=>{console.log(e),t()},{once:!0})}),e.hass=de()),e.panel={config:{mode:null}},e._fetchConfig()}(),window.loadCardHelpers&&i()})});function fe(t,e){const i={type:"error",error:t,origConfig:e},n=document.createElement("hui-error-card");return customElements.whenDefined("hui-error-card").then(()=>{const t=document.createElement("hui-error-card");t.setConfig(i),n.parentElement&&n.parentElement.replaceChild(t,n)}),ge.then(()=>{ue("ll-rebuild",{},n)}),n}function _e(t,e){if(!e||"object"!=typeof e||!e.type)return fe(`No ${t} type configured`,e);let i=e.type;if(i=i.startsWith(pe)?i.substr(7):`hui-${i}-${t}`,customElements.get(i))return function(t,e){let i=document.createElement(t);try{i.setConfig(JSON.parse(JSON.stringify(e)))}catch(t){i=fe(t,e)}return ge.then(()=>{ue("ll-rebuild",{},i)}),i}(i,e);const n=fe(`Custom element doesn't exist: ${i}.`,e);n.style.display="None";const s=setTimeout(()=>{n.style.display=""},2e3);return customElements.whenDefined(i).then(()=>{clearTimeout(s),ue("ll-rebuild",{},n)}),n}const ve=(t,e)=>{const i=(()=>{const t=document.body;if(t.querySelector("action-handler"))return t.querySelector("action-handler");const e=document.createElement("action-handler");return t.appendChild(e),e})();i&&i.bind(t,e)},ye=mt(class extends gt{update(t,[e]){return ve(t.element,e),I}render(t){}});function be(t){return ye({hasHold:Kt(t.hold_action),hasDoubleClick:Kt(t.double_tap_action)})}function $e(t,e){return t=>{((t,e,i,n)=>{Jt(t,"hass-action",{config:i,action:n})})(t.target,0,e,t.detail.action)}}const we=new WeakMap;function xe(t,e,i){if(!e||e.position!=i)return"";const n=we.get(t);if(n&&n.pbConfig===e)return n.paperButtons;const s=function(t){if(me)return me.createRowElement(t);const e=new Set(["call-service","cast","conditional","divider","section","select","weblink"]),i={alert:"toggle",automation:"toggle",climate:"climate",cover:"cover",fan:"toggle",group:"group",input_boolean:"toggle",input_number:"input-number",input_select:"input-select",input_text:"input-text",light:"toggle",lock:"lock",media_player:"media-player",remote:"toggle",scene:"scene",script:"script",sensor:"sensor",timer:"timer",switch:"toggle",vacuum:"toggle",water_heater:"climate",input_datetime:"input-datetime",none:void 0};if(!t)return fe("Invalid configuration given.",t);if("string"==typeof t&&(t={entity:t}),"object"!=typeof t||!t.entity&&!t.type)return fe("Invalid configuration given.",t);const n=t.type||"default";return e.has(n)||n.startsWith(pe)?_e("row",t):_e("entity-row",{type:i[t.entity?t.entity.split(".",1)[0]:"none"]||"text",...t})}(Object.assign({type:"custom:paper-buttons-row"},e));var r;return r=s,document.querySelector("hc-main")?document.querySelector("hc-main").provideHass(r):document.querySelector("home-assistant")&&document.querySelector("home-assistant").provideHass(r),we.set(t,{pbConfig:e,paperButtons:s}),customElements.get("paper-buttons-row")||customElements.whenDefined("paper-buttons-row").then(()=>{we.delete(t),t.requestUpdate()}),s}const Se=o`
  .generic-entity-row {
    display: flex;
    align-items: center;
    flex-direction: row;
    justify-content: space-between;
  }
  .info {
    margin-left: 16px;
    margin-right: 8px;
    flex: 1 1 30%;
  }
  .info,
  .info > * {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  state-badge {
    flex: 0 0 40px;
  }
`,Ae=t=>(t=Math.abs(t))<10?`0${t}`:t;function Ce(t,e,i){return t?`${t}:${Ae(e)}:${Ae(i)}`:e?`${e}:${Ae(i)}`:""+i}const Ee=t=>Ce(Math.trunc(t/3600),Math.trunc(t%3600/60),Math.trunc(t%3600%60)),ke=t=>{let e=Math.trunc(t/3600),i=Math.ceil(t%3600/60);return 60==i&&(e+=1,i=0),Ce(0,e,i)};function Me(t){const e=Math.trunc(t);return t<0&&0===e?"-"+-e:e.toString()}function Oe(t,e,{duration:i,num:n=t=>t}={}){return"hms"==e?n(Ee(t)):"hm"==e?n(ke(t)):"d"==e?n(""+Math.ceil(t/24/3600)):"h"==e?n(""+Math.ceil(t/3600)):"m"==e?n(""+Math.ceil(t/60)):"s"==e?n(""+Math.ceil(t)):e.replace(/%(?:(ela|dur):)?(\w+)/g,(e,s,r)=>{var o;if(!s&&r.startsWith("perc")){if(!i)return e;const s=Math.min(Math.max((i-t)/i*100,0),100);return n(""+Math.floor(s))+r.substring(4)}let a=t;if(s){if(null==i)return e;a="dur"===s?i:Math.max(i-t,0)}return null!==(o=function(t,e,i){const n=e.toLowerCase();return n.startsWith("hms")?i(Ee(t))+e.substring(3):n.startsWith("hm")?i(ke(t))+e.substring(2):e.startsWith("d")?i(""+Math.ceil(t/24/3600))+e.substring(1):e.startsWith("h")?i(""+Math.ceil(t/3600))+e.substring(1):e.startsWith("m")?i(""+Math.ceil(t/60))+e.substring(1):e.startsWith("s")?i(""+Math.ceil(t))+e.substring(1):e.startsWith("HH")?i(""+Ae(Math.trunc(t%86400/3600)))+e.substring(2):e.startsWith("MM")?i(""+Ae(Math.trunc(t%3600/60)))+e.substring(2):e.startsWith("SS")?i(""+Ae(Math.trunc(t%60)))+e.substring(2):e.startsWith("D")?i(Me(t/24/3600))+e.substring(1):e.startsWith("H")?i(Me(t%86400/3600))+e.substring(1):e.startsWith("M")?i(Me(t%3600/60))+e.substring(1):e.startsWith("S")?i(Me(t%60))+e.substring(1):void 0}(a,r,n))&&void 0!==o?o:e})}const De=t=>t.replace(/\d/g,"4");function Ne(t){return Object.assign(Object.assign({active_state:["active","on","manual","program","once_program"],pause_state:"paused",waiting_state:"waiting",guess_mode:!1,end_time:{attribute:"end_time"},start_time:{attribute:"start_time"},duration:{attribute:"duration"},remain_time:{attribute:"remain_time"},sync_issues:"show",bar_width:"calc(70% - 7em)",bar_height:"8px",text_min_width:"3.5em",bar_background:"#eee",bar_foreground:"var(--mdc-theme-primary, #6200ee);",bar_radius:"0",layout:"normal",resolution:"seconds"},t),{translations:Object.assign({scheduled_for:"Scheduled for",once_program:"Once Program",program:"Program",manual:"Manual",waiting:"Waiting"},t.translations)})}function He(t,e,i,n,s=!0){if(!e)return"";if(n&&n[e])return n[e];if(i){const n=function(t,e,i,n){var s=void 0!==n?n:e.state;if("unknown"===s||"unavailable"===s)return t("state.default."+s);if(e.attributes.unit_of_measurement)return Zt(s,i)+" "+e.attributes.unit_of_measurement;var r=function(t){return function(t){return t.substr(0,t.indexOf("."))}(t.entity_id)}(e);if("input_datetime"===r){var o;if(!e.attributes.has_time)return o=new Date(e.attributes.year,e.attributes.month-1,e.attributes.day),Yt(o,i);if(!e.attributes.has_date){var a=new Date;return o=new Date(a.getFullYear(),a.getMonth(),a.getDay(),e.attributes.hour,e.attributes.minute),qt(o,i)}return o=new Date(e.attributes.year,e.attributes.month-1,e.attributes.day,e.attributes.hour,e.attributes.minute),Bt(o,i)}return"humidifier"===r&&"on"===s&&e.attributes.humidity?e.attributes.humidity+" %":"counter"===r||"number"===r?Zt(s,i):e.attributes.device_class&&t("component."+r+".state."+e.attributes.device_class+"."+e.state)||t("component."+r+".state._."+e.state)||e.state}(t.localize,i,t.locale,e);if(n!==e)return s?n:n.toLowerCase()}const r=function(t,e){return"idle"===e?t.localize("component.timer.state._.idle"):"paused"===e?t.localize("component.timer.state._.paused"):"active"===e?t.localize("component.timer.state._.active"):"on"===e?t.localize("component.switch.state._.on"):void 0}(t,e);return r?s?r:r.toLowerCase():s?e[0].toUpperCase()+e.substring(1):e}class Te extends rt{constructor(){super(...arguments),this.sharedShapes="",this._previousClockCorrection=0,this._browserClockCorrection=0,this._renderedShape="",this.textShape=""}disconnectedCallback(){super.disconnectedCallback(),this._clearInterval()}connectedCallback(){if(super.connectedCallback(),this.config&&this.hass){const t=this.hass.states[this.config.entity];this._startInterval(t)}}_mode(){return function(t,e,i){return e.guess_mode&&ae(t,e,i)||le(t,e,i)}(this.hass,this.config,this._browserClockCorrection)}render(){var t,e,i,n;this._renderedShape="";const s=this.hass.states[this.config.entity];if(this._error)return L`<hui-warning>${this._error.message}</hui-warning>`;let r,o=0;try{o=null!==(t=ie(this.hass,this.config,s,this._browserClockCorrection))&&void 0!==t?t:0}catch(t){return L`<hui-warning>${t}</hui-warning>`}o>100&&(o=100);try{r=Object.assign(Object.assign({},this.modConfig),{icon:null!==(i={active:this.modConfig.active_icon,pause:null!==(e=this.modConfig.pause_icon)&&void 0!==e?e:this.modConfig.active_icon,waiting:this.modConfig.waiting_icon,idle:this.modConfig.idle_icon}[this._mode()])&&void 0!==i?i:this.modConfig.icon})}catch(t){return L`<div>${t}</div>`}const a="none"!==(null===(n=r.tap_action)||void 0===n?void 0:n.action)?"pointer":"";switch(this._mode()){case"active":return this._renderRow(r,L`
        ${this._renderBar(o)}
        ${this._renderTime(a)}
      `);case"pause":return this._renderRow(r,L`
        ${this._renderStatus(a,"")}
        ${this._renderTime(a)}
      `);case"waiting":return this._renderRow(r,L`
        ${this._renderStatus(a,((t,e,i)=>{const n=re(t,i,e.start_time),s=new Date(Gt(n)),r=JSON.parse(localStorage.getItem("selectedLanguage")||'"en"')||"en";return qt(s,r)})(this.hass,this.config,s))}
      `);default:const t=this.modConfig.text_width&&0===parseInt(this.modConfig.text_width)?"visibility: hidden":"";return this._renderRow(r,L`
        <div class="text-content value ${a}" style=${t}
        @action=${this._innerActions?$e(this.hass,this.config):U}
       .actionHandler=${this._innerActions?be(this.config):U}
        >${this._renderState()}</div>
      `)}}_renderState(){var t,e;const i=this.hass.states[this.config.entity],n=null!==(e=null===(t=this.config.state)||void 0===t?void 0:t.fixed.replace(/^pause$/,"paused"))&&void 0!==e?e:i.state;return this.localize(n,i)}localize(t,e,i=!0){return He(this.hass,t,e,this.config.translations,i)}_renderRow(t,e){const i=this._warning?L`<hui-warning>${this._warning}</hui-warning>`:"";return this.modConfig.full_row||"full_row"===this.modConfig.layout?L`${i}<div class="flex" @action=${$e(this.hass,t)} .actionHandler=${be(t)}> ${e}</div>${this._renderDebug()}`:("hide_name"===this.modConfig.layout&&(t=Object.assign(Object.assign({},t),{name:""})),L`
      ${i}
      ${function(t,e,i,n){var s;if(!i||!n)return L``;const r=n.entity?i.states[n.entity]:void 0;if(!r&&!n.name&&!n.state)return L`<hui-warning>Entity ${n.entity} not found.  To use without an entity, specify name and state.</hui-warning>`;const o=he(i,r,n.name),a="none"!==(null===(s=n.tap_action)||void 0===s?void 0:s.action)?"pointer":"";return L`<div class="generic-entity-row">
    <state-badge
      class="${a}"
      .hass=${i}
      .stateObj=${r}
      .overrideIcon=${n.icon}
      .overrideImage=${n.image}
      .stateColor=${n.state_color}
      tabindex="${a?"0":void 0}"
      @action=${$e(0,n)}
      .actionHandler=${be(n)}
    ></state-badge>
    ${o?L`<div class="info ${a}" .title=${o}
        @action=${$e(0,n)}
        .actionHandler=${be(n)}
        >${o}</div>`:""}
    ${xe(t,n.extend_paper_buttons_row,"center")}
    ${e}
    ${xe(t,n.extend_paper_buttons_row,"right")}
  </div>`}(this,e,this.hass,t)}
      ${this._renderDebug()}
    `)}_duration(){var t;try{const e=this.hass.states[this.config.entity];return null!==(t=te(this.hass,this.config,e))&&void 0!==t?t:void 0}catch(t){return}}_renderTime(t){const e=this.modConfig.format?this.modConfig.format:function(t,e){switch("automatic"===e?function(t){return t>=3600?"minutes":"seconds"}(t):e){case"seconds":return"hms";case"minutes":return"hm"}}(this._timeRemaining||0,this.modConfig.resolution),i=this._timeRemaining||0,n=this._duration(),s=Oe(i,e,{duration:n}),r=this._autoTextWidth;return r&&(this._renderedShape=Oe(i,e,{duration:n,num:De})),L`<div class="text-content value ${t} ${r?"auto-width":""}"
      style=${this._textStyle()}
      data-shape=${r?`${this._renderedShape}\n${this.sharedShapes}`:U}
      @action=${this._innerActions?$e(this.hass,this.config):U}
      .actionHandler=${this._innerActions?be(this.config):U}>
      ${s}
    </div>`}_renderStatus(t,e){var i,n;const s=this.hass.states[this.config.entity];return null!==(n=null===(i=this.config.state)||void 0===i?void 0:i.fixed)&&void 0!==n||s.state,L`
      <div class="status ${t}" style=${this._statusStyle(!!e)}
        @action=${this._innerActions?$e(this.hass,this.config):U}
        .actionHandler=${this._innerActions?be(this.config):U}>
      ${this._renderState()}
      ${e}
    </div>`}get _autoTextWidth(){return!this.modConfig.text_width||"auto"===this.modConfig.text_width}get _isFullRow(){return!(!this.modConfig.full_row&&"full_row"!==this.modConfig.layout)}get _innerActions(){return!this._isFullRow}get _bar_width(){return this._isFullRow?this._autoTextWidth?"auto":`calc(100% - ${this.modConfig.text_width})`:"hide_name"===this.modConfig.layout?"auto":this.modConfig.bar_width}_renderBar(t){var e;this.modConfig.invert&&(t=100-t);let i={width:this._bar_width,direction:this.modConfig.bar_direction};"hide_name"===this.modConfig.layout?i=Object.assign(Object.assign({},i),{"flex-grow":"1","margin-left":"8px"}):this._isFullRow&&this._autoTextWidth&&(i=Object.assign(Object.assign({},i),{"flex-grow":"1"}));const n=vt(i),s=this._barStyle("100%",this.modConfig.bar_background),r=this._barStyle(t+"%",this.modConfig.bar_foreground),o="none"!==(null===(e=this.config.tap_action)||void 0===e?void 0:e.action)?"pointer":"";return L`<div class="bar-container ${o}" style=${n}
      @action=${this._innerActions?$e(this.hass,this.config):U}
      .actionHandler=${this._innerActions?be(this.config):U}>
      <div class="bar" style=${s}>
        <div style=${r}>
      </div>
      ${this.modConfig.bar_icon?this._renderBarIcon(t):U}
    </div>`}_renderBarIcon(t){const e=`max(${this.modConfig.bar_height}, 22px)`;return L`<ha-icon class="bar-icon" .icon=${this.modConfig.bar_icon} style=${vt({width:e,height:e,color:this.modConfig.bar_foreground.replace(/;\s*$/,""),"inset-inline-start":`calc(${t}% - ${t/100} * ${e})`})}></ha-icon>`}_renderDebug(){var t;if(!this.config.debug)return;const e=this.hass.states[this.config.entity];let i,n="err",s="err",r=!1,o="err",a="err",l="";try{s=this.config.guess_mode?"guessed":"explicit",i="idle"!=this._mode()?ee(this.hass,this.config,e,this._browserClockCorrection):void 0,r=!!i&&i>0&&"active"!=this._mode(),n=le(this.hass,this.config,this._browserClockCorrection)||"N/A",o=ae(this.hass,this.config,this._browserClockCorrection)||"N/A",a=te(this.hass,this.config,e)}catch(t){l="Error calculating duration:"+t}return L`<code>
      State: ${null!==(t=null==e?void 0:e.state)&&void 0!==t?t:"No entity specified"} (state mode = ${n})<br>
      Mode: ${this._mode()} (${s}; guess mode produces ${o})<br>
      Duration: ${a} second<br>
      Time remaining: ${i}<br>
      Counter: ${this._timeRemaining}<br>
      ${r?L`<b>Did you set active_state?</b>`:""}
      ${l||""}
      ${e?L`<small>Attr: ${JSON.stringify(e.attributes)}</small>`:""}
    </code>`}_checkForSyncIssues(t){if(!t||!this.config.entity)return;const e=this.hass.states[this.config.entity];if(t.states[this.config.entity]==e)return;const i=Date.parse(e.last_updated)-Date.now();"show"==this.config.sync_issues&&Math.abs(i)>500?(Math.abs(i-this._previousClockCorrection)<500&&(this._warning=this._generateSyncWarning(i)),this._previousClockCorrection=i):"fix"==this.config.sync_issues&&Math.abs(i)<6e4&&(this._browserClockCorrection=i)}_generateSyncWarning(t){const e=t>0?"ahead of":"behind",i=Math.abs(t)/1e3;return L`${`Detected sync issues: Home Assistant clock is ${i}s ${e} app time.`} <a href="https://github.com/rianadon/timer-bar-card#sync-issues">Learn more.</a>`}shouldUpdate(t){if(!this.config)return!1;if(t.has("_timeRemaining"))return!0;const e=t.get("hass");if(this._checkForSyncIssues(e),!e||!this.hass)return!0;if(ce(e,this.hass))return!0;const i=function(t){const e=[],i=t=>{t&&"entity"in t&&e.push(t.entity),t&&"script"in t&&e.push(t.script)};return(t=>{t&&e.push(t)})(t.entity),i(t.duration),i(t.remain_time),i(t.start_time),i(t.end_time),e}(this.config);return function(t,e,i){for(const n of t)if(e.states[n]!=i.states[n])return!0;return!1}(i,e,this.hass)}updated(t){if(super.updated(t),this._renderedShape!==this.textShape&&(this.textShape=this._renderedShape,this.dispatchEvent(new Event("timer-bar-text-shape",{bubbles:!0}))),t.has("hass")){const t=this.hass.states[this.config.entity];this._startInterval(t)}}_clearInterval(){this._interval&&(window.clearTimeout(this._interval),this._interval=void 0)}_startInterval(t){this._clearInterval(),this._calculateRemaining(t),"active"===this._mode()&&this._scheduleTick(t)}_scheduleTick(t){var e;const i=null!==(e=this._timeRemaining)&&void 0!==e?e:NaN,n=i-Math.floor(i),s=Number.isFinite(i)?1e3*n+30:1e3;this._interval=window.setTimeout(()=>{this._interval=void 0,this._calculateRemaining(t),"active"===this._mode()&&this._scheduleTick(t)},s)}_calculateRemaining(t){try{this._timeRemaining="idle"!=this._mode()?ee(this.hass,this.config,t,this._browserClockCorrection):void 0,this._error=void 0}catch(t){console.error(t),this._error=t}}_barStyle(t,e){return vt({width:t,background:e,height:this.modConfig.bar_height,"border-radius":this.modConfig.bar_radius})}_textStyle(){return vt({width:this._autoTextWidth?void 0:this.modConfig.text_width,"min-width":this._autoTextWidth?this.modConfig.text_min_width:void 0,"flex-shrink":"0"})}_statusStyle(t){let e=this._bar_width;const i=this._autoTextWidth?this.modConfig.text_min_width:this.modConfig.text_width;t&&parseFloat(i)&&(e=`calc(${this._bar_width} + ${i})`);const n=this._isFullRow&&this._autoTextWidth?"1":void 0;return vt({width:e,"flex-grow":n,color:"var(--secondary-text-color, #eee)"})}static get styles(){return[o`
      :host {
        display: flex;
        flex-direction: column;
        justify-content: center;
      }
      .pointer { cursor: pointer; }
      .flex { display: flex; height: 40px; align-items: center; justify-content: flex-end; }
      .bar-container {
        position: relative;
        min-height: 1.5em;
        display: flex;
        flex-shrink: 0;
        align-items: center;
      }
      .bar { margin-top: 2px; overflow: hidden; }
      .bar-icon {
        position: absolute;
        inset-block: 2px 0; /* centered on the bar, which sits 2px down */
        margin-block: auto;
        display: flex;
        box-sizing: border-box;
        padding: 3px;
        --mdc-icon-size: 100%;
        background-color: var(--ha-card-background, var(--card-background-color, white));
        border-radius: 50%;
      }
      .status { line-height: 1.5em; flex-shrink: 0; }
      .text-content { text-align: right; text-align: end; overflow: hidden; }
      .text-content.auto-width {
        /* Spacing sits inside text_min_width so short times look as they did with a fixed width */
        box-sizing: border-box;
        padding-inline-start: 8px;
      }
      /* Invisible, zero-height lines that set the width: this row's shape, then the card's */
      .text-content.auto-width::before {
        content: attr(data-shape);
        white-space: pre;
        display: block;
        height: 0;
        visibility: hidden;
      }
      code {
        display: block;
        background-color: var(--secondary-background-color);
        margin: 0.5em 0 0 0;
        padding: 0.7rem;
        font-size: 0.9em;
        word-break: break-all;
      }
    `,Se]}get modConfig(){var t,e,i;if(!this.config.modifications)return this.config;const n=this.hass.states[this.config.entity],s=null!==(t="idle"!=this._mode()?ee(this.hass,this.config,n,this._browserClockCorrection):void 0)&&void 0!==t?t:1/0,r=(null!==(e=te(this.hass,this.config,n))&&void 0!==e?e:0)-s,o=null!==(i=ie(this.hass,this.config,n,this._browserClockCorrection))&&void 0!==i?i:0,a=100-o;let l=this.config;for(const t of this.config.modifications){if(t.greater_than_eq||t.greater_than)throw new Error("Mod format has changed! See the release notes and readme for details");t.remaining&&"string"==typeof t.remaining&&t.remaining.endsWith("%")?a<=parseFloat(t.remaining)&&(l=Object.assign(Object.assign({},l),t)):t.remaining?s<=Xt(t.remaining,"remaining")&&(l=Object.assign(Object.assign({},l),t)):t.elapsed&&"string"==typeof t.elapsed&&t.elapsed.endsWith("%")?o>=parseFloat(t.elapsed)&&(l=Object.assign(Object.assign({},l),t)):t.elapsed&&r>=Xt(t.elapsed,"elapsed")&&(l=Object.assign(Object.assign({},l),t))}return l}}t([ct()],Te.prototype,"hass",void 0),t([ct()],Te.prototype,"config",void 0),t([ct()],Te.prototype,"sharedShapes",void 0),t([ht()],Te.prototype,"_interval",void 0),t([ht()],Te.prototype,"_timeRemaining",void 0),t([ht()],Te.prototype,"_previousClockCorrection",void 0),t([ht()],Te.prototype,"_browserClockCorrection",void 0),t([ht()],Te.prototype,"_error",void 0),t([ht()],Te.prototype,"_warning",void 0);const Re=t=>{let e=[];function i(i,n){t=n?i:Object.assign(Object.assign({},t),i);let s=e;for(let e=0;e<s.length;e++)s[e](t)}return{get state(){return t},action(e){function n(t){i(t,!1)}return function(){let i=[t];for(let t=0;t<arguments.length;t++)i.push(arguments[t]);let s=e.apply(this,i);if(null!=s)return s instanceof Promise?s.then(n):n(s)}},setState:i,subscribe:t=>(e.push(t),()=>{!function(t){let i=[];for(let n=0;n<e.length;n++)e[n]===t?t=null:i.push(e[n]);e=i}(t)})}},je=(t,e,i,n,s)=>((t,e,i,n)=>{if(t[e])return t[e];let s,r=0,o=Re();const a=()=>i(t).then(t=>o.setState(t,!0)),l=()=>a().catch(e=>{if(t.connected)throw e});return t[e]={get state(){return o.state},refresh:a,subscribe(e){r++,1===r&&(n&&(s=n(t,o)),t.addEventListener("ready",l),l());const i=o.subscribe(e);return void 0!==o.state&&setTimeout(()=>e(o.state),0),()=>{i(),r--,r||(s&&s.then(t=>{t()}),t.removeEventListener("ready",a))}}},t[e]})(n,t,e,i).subscribe(s),Pe=t=>t.sendMessagePromise({type:"config/entity_registry/list"}),Le=(t,e)=>t.subscribeEvents(function(t,e){var i;return function(){var n=[].slice.call(arguments),s=!i;clearTimeout(i),i=setTimeout(function(){i=null},e),s&&t.apply(this,n)}}(()=>Pe(t).then(t=>e.setState(t,!0)),500),"entity_registry_updated"),Ie=o`
  opensprinkler-timer-bar-entity-row {
    height: var(--opensprinkler-timer-height);
  }

  opensprinkler-state {
    height: var(--opensprinkler-line-height);
    color: var(--primary-text-color);
    display: flex;
    justify-content: center;
    flex-direction: column;
  }

  .header {
    margin-left: 56px;
    margin-top: 16px;
    color: var(--secondary-text-color);
  }
`;let Ue=class extends rt{constructor(){super(...arguments),this._initialized=!1}setConfig(t){this._config=t,this.loadCardHelpers()}shouldUpdate(){return this._initialized||this._initialize(),!0}_computeLabel(t){return"device"==t.name?"Device (Required)":"name"==t.name?"Name (Optional)":""}render(){if(!this.hass||!this._helpers)return L``;return L`
      <div class="card-config">
          <ha-form
            .hass=${this.hass}
            .data=${this._config}
            .schema=${[{name:"device",selector:{device:{integration:"opensprinkler",manufacturer:"OpenSprinkler"}}},{name:"name",selector:{text:{}}}]}
            .computeLabel=${this._computeLabel}
            @value-changed=${this._valueChanged}
          ></ha-form>
      </div>
    `}_initialize(){void 0!==this.hass&&void 0!==this._config&&void 0!==this._helpers&&(this._initialized=!0)}async loadCardHelpers(){this._helpers=await window.loadCardHelpers()}_valueChanged(t){Jt(this,"config-changed",{config:t.detail.value})}static get styles(){return o`
      .option {
        padding: 4px 0px;
        cursor: pointer;
      }
      .row {
        display: flex;
        margin-bottom: -14px;
        pointer-events: none;
      }
      .title {
        padding-left: 16px;
        margin-top: -6px;
        pointer-events: none;
      }
      .secondary {
        padding-left: 40px;
        color: var(--secondary-text-color);
        pointer-events: none;
      }
      .values {
        padding-left: 16px;
        background: var(--secondary-background-color);
        display: grid;
      }
      ha-formfield {
        padding-bottom: 8px;
      }
    `}};t([ct({attribute:!1})],Ue.prototype,"hass",void 0),t([ht()],Ue.prototype,"_config",void 0),t([ht()],Ue.prototype,"_helpers",void 0),Ue=t([at("opensprinkler-card-editor")],Ue);
/**
 * @license
 * Copyright 2018 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const We=mt(class extends gt{constructor(t){var e;if(super(t),t.type!==ut||"class"!==t.name||(null===(e=t.strings)||void 0===e?void 0:e.length)>2)throw Error("`classMap()` can only be used in the `class` attribute and must be the only part in the attribute.")}render(t){return" "+Object.keys(t).filter(e=>t[e]).join(" ")+" "}update(t,[e]){var i,n;if(void 0===this.it){this.it=new Set,void 0!==t.strings&&(this.nt=new Set(t.strings.join(" ").split(/\s/).filter(t=>""!==t)));for(const t in e)e[t]&&!(null===(i=this.nt)||void 0===i?void 0:i.has(t))&&this.it.add(t);return this.render(e)}const s=t.element.classList;this.it.forEach(t=>{t in e||(s.remove(t),this.it.delete(t))});for(const t in e){const i=!!e[t];i===this.it.has(t)||(null===(n=this.nt)||void 0===n?void 0:n.has(t))||(i?(s.add(t),this.it.add(t)):(s.remove(t),this.it.delete(t)))}return I}});
/**
 * @license
 * Copyright 2018 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */class ze extends rt{render(){if(!this.hass||!this.config)return L``;const t=this.secondaryText||this.config.secondary_info,e=this.config.title?"font-size: 1.1em":"",i=this.config.hide_dots;return L`
      <state-badge
        class=${We({pointer:i,active:!!this.config.active})}
        .hass=${this.hass}
        .overrideIcon=${this.config.icon}
        .overrideImage=${this.config.image}
        .stateColor=${this.config.state_color}
        .stateObj=${this.stateObj}
        @click=${this._handleClick}
        tabindex=${(t=>null!=t?t:U)(i?"0":void 0)}
      ></state-badge>
      <div
        class="info ${We({"text-content":!t})}"
      >
        <span style=${e}>${this.config.name}</span>
        ${t?L`<div class="secondary">${this.secondaryText}</div>`:""}
      </div>
      <slot></slot>
      ${this.config.hide_dots?"":L`<mwc-icon-button
        class="more-info"
        label="Open more info"
        @click=${this._handleClick}
        tabindex="0"
        style="margin-inline-end: -8px"
      >
        <ha-svg-icon .path=${"M12,16A2,2 0 0,1 14,18A2,2 0 0,1 12,20A2,2 0 0,1 10,18A2,2 0 0,1 12,16M12,10A2,2 0 0,1 14,12A2,2 0 0,1 12,14A2,2 0 0,1 10,12A2,2 0 0,1 12,10M12,4A2,2 0 0,1 14,6A2,2 0 0,1 12,8A2,2 0 0,1 10,6A2,2 0 0,1 12,4Z"}></ha-svg-icon>
      </mwc-icon-button>`}
    `}updated(t){super.updated(t),t.has("hass")&&this.toggleAttribute("rtl",Ft(this.hass))}_handleClick(){Jt(this,"hass-more-info",{entityId:this.config.entity})}static get styles(){return o`
      :host {
        display: flex;
        align-items: center;
        flex-direction: row;
        --mdc-icon-button-size: 40px;
      }
      .info {
        margin-left: 16px;
        margin-right: 8px;
        flex: 1 1 30%;
      }
      .info,
      .info > * {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .flex ::slotted(*) {
        margin-left: 8px;
        min-width: 0;
      }
      .flex ::slotted([slot="secondary"]) {
        margin-left: 0;
      }
      .secondary,
      ha-relative-time {
        color: var(--secondary-text-color);
      }
      state-badge {
        flex: 0 0 40px;
      }
      :host([rtl]) .flex {
        margin-left: 0;
        margin-right: 16px;
      }
      :host([rtl]) .flex ::slotted(*) {
        margin-left: 0;
        margin-right: 8px;
      }
      .pointer {
        cursor: pointer;
      }
      state-badge.active {
        color: var(--state-active-color);
        --state-icon-color: var(--state-active-color);
      }
      .more-info {
        color: var(--secondary-text-color);
      }
    `}}t([ct({attribute:!1})],ze.prototype,"hass",void 0),t([ct()],ze.prototype,"stateObj",void 0),t([ct()],ze.prototype,"config",void 0),t([ct()],ze.prototype,"secondaryText",void 0),customElements.define("opensprinkler-generic-entity-row",ze);const Ye=["waiting"],Be=["program","once_program","manual","on"],qe=[...Be,...Ye],Fe=t=>"station"===t.attributes.opensprinkler_type&&t.entity_id.startsWith("sensor."),Ze=t=>"program"===t.attributes.opensprinkler_type&&t.entity_id.startsWith("binary_sensor."),Ve=t=>"controller"===t.attributes.opensprinkler_type&&t.entity_id.startsWith("switch."),Je=t=>"run_once"===t.entity_id,Ke=t=>{var e;return!(null===(e=t.attributes)||void 0===e?void 0:e.opensprinkler_type)},Qe=t=>t.entity_id.startsWith("switch."),Ge=t=>t.entity_id.startsWith("binary_sensor.")&&t.entity_id.endsWith("rain_delay_active"),Xe=t=>t.entity_id.startsWith("sensor.")&&t.entity_id.endsWith("rain_delay_stop_time");function ti(t){return t(Fe).some(t=>254===t.attributes.running_program_id)}const ei=t=>Ye.includes(t.state),ii=t=>qe.includes(t.state),ni=t=>Be.includes(t.state);function si(t){return t.attributes.name||t.attributes.friendly_name.replace(/ Station Status$/,"").replace(/ Program Running$/,"").replace(/^OpenSprinkler /,"")}const ri=(t,e)=>Fe(t)&&"idle"===t.state&&!t.attributes.is_master&&null!=t.attributes.index&&e(t=>"station"===t.attributes.opensprinkler_type&&t.entity_id.startsWith("binary_sensor.")).some(e=>e.attributes.index==t.attributes.index&&"on"===e.state);function oi(t,e,i=!1){var n,s;return"on"===(null!==(s=null===(n=e(Qe).find(e=>e.attributes.index==t.attributes.index&&e.attributes.opensprinkler_type==t.attributes.opensprinkler_type))||void 0===n?void 0:n.state)&&void 0!==s?s:i&&"on")}function ai(t){return"small"===t?"32px":"medium"===t?"36px":void 0}class li extends HTMLElement{async connectedCallback(){if(this.element)return;const t=await window.loadCardHelpers();this.element||(this.element=t.createRowElement(this._config),this.element.hass=this._hass,this.appendChild(this.element))}set hass(t){this._hass=t,this.element&&(this.element.hass=t)}set config(t){var e;this._config=t,(null===(e=this.element)||void 0===e?void 0:e.setConfig)&&this.element.setConfig(t)}}function ci(t,e,i){let n;if(!t)return L`<hui-warning>Entity not found</hui-warning>`;if("string"==typeof t){const i=e.states[t];if(!i)return L`<hui-warning>Entity ${t} not found</hui-warning>`;n={entity:t,name:i.attributes.opensprinkler_type?si(i):void 0}}else n=t;return L`<opensprinkler-state .config=${n} .hass=${e} @hass-more-info=${i}></opensprinkler-state>`}window.customElements.define("opensprinkler-state",li);let hi=class extends rt{constructor(){super(...arguments),this._loading=!1,this._stopping=!1}updated(t){super.updated(t),t.has("hass")&&(this._loading=!1,this.entities(Fe).every(t=>"idle"===t.state)&&(this._stopping=!1))}render(){var t,e;if(!this.entity)return L`<hui-warning>Entity not found</hui-warning>`;const i=this._loading||this._stopping,n=this._enabled();if(void 0===n)return L`<hui-warning>Enable switch for entity not found</hui-warning>`;const s={entity:this.entity.entity_id,name:null!==(t=this.name)&&void 0!==t?t:si(this.entity),icon:null!==(e=this.icon)&&void 0!==e?e:this._icon(n),hide_dots:this.config.hide_dots,active:this.config.state_color&&this._on()};return L`<opensprinkler-generic-entity-row .config=${s} .hass=${this.hass} .stateObj=${this.entity}>
      ${this._state(n)}
      ${this.entity.attributes.is_master?"":i?L`<mwc-circular-progress indeterminate density="-4"></mwc-circular-progress>`:L`<mwc-icon-button label="Run station" class="button" @click=${()=>this._toggleEntity(this.entity)} .disabled=${!n&&!Ze(this.entity)}>
        <ha-svg-icon .path=${this._toggleIcon()}></ha-svg-icon>
      </mwc-icon-button>`}
    </opensprinkler-generic-entity-row>`}_state(t){if(Je(this.entity))return"Running";if(Fe(this.entity))return ri(this.entity,this.entities)?"Bundled":"idle"!==this.entity.state||t?"once_program"===this.entity.state?"Once Program":"master_engaged"===this.entity.state?"Master Engaged":He(this.hass,this.entity.state,this.entity):"Disabled";if(Ze(this.entity)){const e=this.entity.state;return"off"!==e||t?"on"===e?"Running":"Off":"Disabled"}}_icon(t){return Je(this.entity)?this.config.icons.run_once:Fe(this.entity)?this._iconFromSet(this._on(),t,this.config.icons.station):Ze(this.entity)?this._iconFromSet(this._on(),t,this.config.icons.program):void 0}_on(){return!!Je(this.entity)||(Fe(this.entity)?ni(this.entity)||ri(this.entity,this.entities):Ze(this.entity)&&"on"===this.entity.state)}_iconFromSet(t,e,i){return t&&e?i.active:!t&&e?i.idle:t&&!e?i.active_disabled:t||e?void 0:i.idle_disabled}_toggleIcon(){return ii(this.entity)?"M18,18H6V6H18V18Z":"M8,5.14V19.14L19,12.14L8,5.14Z"}_enabled(){return!!Je(this.entity)||oi(this.entity,this.entities)}_toggleEntity(t){const e=ii(t)?"stop":"run";let i=t.entity_id;const n="stop"===e&&Ze(t);"run_once"===i||n?(this._stopping=!0,i=this.entities(Ve)[0].entity_id):this._loading=!0,"run"===e&&Fe(t)?this.hass.callService("opensprinkler",e,{entity_id:i,run_seconds:this._runtime()}):this.hass.callService("opensprinkler",e,{entity_id:i})}_runtime(){var t;if(!(null===(t=this.config.input_number)||void 0===t?void 0:t.entity))return;const e=this.hass.states[this.config.input_number.entity];return e?60*Number(e.state):void 0}static get styles(){return o`
      opensprinkler-generic-entity-row { height: var(--opensprinkler-line-height); }

      .button {
        color: var(--secondary-text-color);
        --mdc-icon-button-size: 40px;
        margin-inline-end: -8px;
        margin-inline-start: 4px;
      }

      mwc-circular-progress {
        margin-inline-start: 8px;
        margin-inline-end: -4px;
      }
    `}};t([ct({attribute:!1})],hi.prototype,"hass",void 0),t([ct({attribute:!1})],hi.prototype,"entities",void 0),t([ct()],hi.prototype,"controller",void 0),t([ct()],hi.prototype,"entity",void 0),t([ct()],hi.prototype,"config",void 0),t([ct()],hi.prototype,"name",void 0),t([ct()],hi.prototype,"icon",void 0),t([ht()],hi.prototype,"_loading",void 0),t([ht()],hi.prototype,"_stopping",void 0),hi=t([at("opensprinkler-control")],hi);const di=o`
  /* prevent clipping of positioned elements */
  paper-dialog-scrollable {
    --paper-dialog-scrollable: {
      -webkit-overflow-scrolling: auto;
    }
  }

  /* force smooth scrolling for iOS 10 */
  paper-dialog-scrollable.can-scroll {
    --paper-dialog-scrollable: {
      -webkit-overflow-scrolling: touch;
    }
  }

  .paper-dialog-buttons {
    align-items: flex-end;
    padding: 8px;
    padding-bottom: max(env(safe-area-inset-bottom), 8px);
  }

  @media all and (min-width: 450px) and (min-height: 500px) {
    ha-paper-dialog {
      min-width: 400px;
    }
  }

  @media all and (max-width: 450px), all and (max-height: 500px) {
    paper-dialog,
    ha-paper-dialog {
      margin: 0;
      width: calc(
        100% - env(safe-area-inset-right) - env(safe-area-inset-left)
      ) !important;
      min-width: calc(
        100% - env(safe-area-inset-right) - env(safe-area-inset-left)
      ) !important;
      max-width: calc(
        100% - env(safe-area-inset-right) - env(safe-area-inset-left)
      ) !important;
      max-height: calc(100% - var(--header-height));

      position: fixed !important;
      bottom: 0px;
      left: env(safe-area-inset-left);
      right: env(safe-area-inset-right);
      overflow: scroll;
      border-bottom-left-radius: 0px;
      border-bottom-right-radius: 0px;
    }
  }

  /* mwc-dialog (ha-dialog) styles */
  ha-dialog {
    --mdc-dialog-min-width: 400px;
    --mdc-dialog-max-width: 600px;
    --mdc-dialog-heading-ink-color: var(--primary-text-color);
    --mdc-dialog-content-ink-color: var(--primary-text-color);
    --justify-action-buttons: space-between;
  }

  ha-dialog .form {
    padding-bottom: 24px;
    color: var(--primary-text-color);
  }

  a {
    color: var(--primary-color);
  }

  /* make dialog fullscreen on small screens */
  @media all and (max-width: 450px), all and (max-height: 500px) {
    ha-dialog {
      --mdc-dialog-min-width: calc(
        100vw - env(safe-area-inset-right) - env(safe-area-inset-left)
      );
      --mdc-dialog-max-width: calc(
        100vw - env(safe-area-inset-right) - env(safe-area-inset-left)
      );
      --mdc-dialog-min-height: 100%;
      --mdc-dialog-max-height: 100%;
      --mdc-shape-medium: 0px;
      --vertial-align-dialog: flex-end;
    }
  }
  mwc-button.warning {
    --mdc-theme-primary: var(--error-color);
  }
  .error {
    color: var(--error-color);
  }
`,ui=o`
  ha-dialog {
    --dialog-surface-position: static;
    --dialog-content-position: static;
  }

  ha-header-bar {
    --mdc-theme-on-primary: var(--primary-text-color);
    --mdc-theme-primary: var(--mdc-theme-surface);
    flex-shrink: 0;
    display: block;
  }

  @media all and (max-width: 450px), all and (max-height: 500px) {
    ha-header-bar {
      --mdc-theme-primary: var(--app-header-background-color);
      --mdc-theme-on-primary: var(--app-header-text-color, white);
      border-bottom: none;
    }
  }

  .heading {
    border-bottom: 1px solid
      var(--mdc-dialog-scroll-divider-color, rgba(0, 0, 0, 0.12));
  }

  @media all and (min-width: 451px) and (min-height: 501px) {
    ha-dialog {
      --mdc-dialog-max-width: 90vw;
    }

    .content {
      width: 352px;
    }

    ha-header-bar {
      width: 400px;
    }

    .main-title {
      overflow: hidden;
      text-overflow: ellipsis;
      cursor: default;
    }

    :host([large]) .content {
      width: calc(90vw - 48px);
    }

    :host([large]) ha-dialog[data-domain="camera"] .content,
    :host([large]) ha-header-bar {
      width: 90vw;
    }
  }

  state-card-content,
  ha-more-info-history,
  ha-more-info-logbook:not(:last-child) {
    display: block;
    margin-bottom: 16px;
  }
`;let pi=class extends rt{constructor(){super(...arguments),this.large=!1}showDialog(t){this._config=t.config,this._config?this.large=!1:this.closeDialog()}closeDialog(){this._config=void 0}render(){if(!this._config)return L``;const t=vt({"--opensprinkler-line-height":ai(this._config.popup_line_height),direction:Ft(this.hass)?"rtl":void 0});return L`
      <ha-dialog
        open
        @closed=${this.closeDialog}
        .heading=${!0}
        hideActions
        data-domain=${"opensprinkler"}
        style=${t}
      >
        <div slot="heading" class="heading">
          <ha-header-bar>
            <mwc-icon-button
              slot="navigationIcon"
              dialogAction="cancel"
              .label=${this.hass.localize("ui.dialogs.more_info_control.dismiss")}
            >
              <ha-svg-icon .path=${"M19,6.41L17.59,5L12,10.59L6.41,5L5,6.41L10.59,12L5,17.59L6.41,19L12,13.41L17.59,19L19,17.59L13.41,12L19,6.41Z"}></ha-svg-icon>
            </mwc-icon-button>
            <div slot="title" class="main-title" @click=${this._enlarge}>
              ${he(this.hass,this.entities(Ve)[0],this._config.name)}
            </div>
          </ha-header-bar>
        </div>
        <div class="content">
          ${this._renderStates()}
          ${this._renderStations()}
          ${this._renderPrograms()}
        </div>
      </ha-dialog>
    `}_renderHeading(t){return L`<div role="heading" class="header">${t}</div>`}_renderState(t){return ci(t.entity_id,this.hass,t=>this._moreInfo(t))}_renderControl(t){return L`<opensprinkler-control .entity=${t}
                   .entities=${this.entities} .hass=${this.hass}
                   .config=${this._config}
                   @hass-more-info=${this._moreInfo}
                ></opensprinkler-control>`}_renderStates(){return this.entities(Ve).map(t=>this._renderState(t)).concat(this.entities(Ke).sort((t,e)=>t.entity_id.includes("sensor_")||t.entity_id.includes("rain_delay")&&!e.entity_id.includes("sensor_")?1:-1).map(t=>this._renderState(t)))}_renderStations(){return[this._renderHeading("Stations"),this._config.input_number?ci(this._config.input_number,this.hass):""].concat(this.entities(Fe).filter(t=>this._shouldShowEntity(t)).map(t=>this._renderControl(t)))}_renderPrograms(){return[this._renderHeading("Programs"),ti(this.entities)?this._renderControl({entity_id:"run_once",state:"on",attributes:{name:"Run Once"}}):L``].concat(this.entities(Ze).filter(t=>this._shouldShowEntity(t)).map(t=>this._renderControl(t)))}_enlarge(){this.large=!this.large}_moreInfo(t){this.closeDialog(),Jt(this.parent,"hass-more-info",t.detail)}_shouldShowEntity(t){return!this._config.hide_disabled||oi(t,this.entities)}static get styles(){return[di,ui,Ie]}};t([ct({attribute:!1})],pi.prototype,"hass",void 0),t([ct({attribute:!1})],pi.prototype,"entities",void 0),t([ct({attribute:!1})],pi.prototype,"parent",void 0),t([ct({type:Boolean,reflect:!0})],pi.prototype,"large",void 0),t([ht()],pi.prototype,"_config",void 0),pi=t([at("opensprinkler-more-info-dialog")],pi);
/**
 * @license
 * Copyright 2020 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const{I:mi}=et,gi=()=>document.createComment(""),fi=(t,e,i)=>{var n;const s=t._$AA.parentNode,r=void 0===e?t._$AB:e._$AA;if(void 0===i){const e=s.insertBefore(gi(),r),n=s.insertBefore(gi(),r);i=new mi(e,n,t,t.options)}else{const e=i._$AB.nextSibling,o=i._$AM,a=o!==t;if(a){let e;null===(n=i._$AQ)||void 0===n||n.call(i,t),i._$AM=t,void 0!==i._$AP&&(e=t._$AU)!==o._$AU&&i._$AP(e)}if(e!==r||a){let t=i._$AA;for(;t!==e;){const e=t.nextSibling;s.insertBefore(t,r),t=e}}}return i},_i=(t,e,i=t)=>(t._$AI(e,i),t),vi={},yi=(t,e=vi)=>t._$AH=e,bi=t=>{var e;null===(e=t._$AP)||void 0===e||e.call(t,!1,!0);let i=t._$AA;const n=t._$AB.nextSibling;for(;i!==n;){const t=i.nextSibling;i.remove(),i=t}},$i=(t,e,i)=>{const n=new Map;for(let s=e;s<=i;s++)n.set(t[s],s);return n},wi=mt(class extends gt{constructor(t){if(super(t),t.type!==pt)throw Error("repeat() can only be used in text expressions")}ct(t,e,i){let n;void 0===i?i=e:void 0!==e&&(n=e);const s=[],r=[];let o=0;for(const e of t)s[o]=n?n(e,o):o,r[o]=i(e,o),o++;return{values:r,keys:s}}render(t,e,i){return this.ct(t,e,i).values}update(t,[e,i,n]){var s;const r=(t=>t._$AH)(t),{values:o,keys:a}=this.ct(e,i,n);if(!Array.isArray(r))return this.ut=a,o;const l=null!==(s=this.ut)&&void 0!==s?s:this.ut=[],c=[];let h,d,u=0,p=r.length-1,m=0,g=o.length-1;for(;u<=p&&m<=g;)if(null===r[u])u++;else if(null===r[p])p--;else if(l[u]===a[m])c[m]=_i(r[u],o[m]),u++,m++;else if(l[p]===a[g])c[g]=_i(r[p],o[g]),p--,g--;else if(l[u]===a[g])c[g]=_i(r[u],o[g]),fi(t,c[g+1],r[u]),u++,g--;else if(l[p]===a[m])c[m]=_i(r[p],o[m]),fi(t,r[u],r[p]),p--,m++;else if(void 0===h&&(h=$i(a,m,g),d=$i(l,u,p)),h.has(l[u]))if(h.has(l[p])){const e=d.get(a[m]),i=void 0!==e?r[e]:null;if(null===i){const e=fi(t,r[u]);_i(e,o[m]),c[m]=e}else c[m]=_i(i,o[m]),fi(t,r[u],i),r[e]=null;m++}else bi(r[p]),p--;else bi(r[u]),u++;for(;m<=g;){const e=fi(t,c[g+1]);_i(e,o[m]),c[m++]=e}for(;u<=p;){const t=r[u++];null!==t&&bi(t)}return this.ut=a,yi(t,c),I}}),xi=[["second",1,45],["minute",60,45],["hour",3600,22],["day",86400,26],["month",2629746,11],["year",31556952,1/0]];
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */window.customCards=window.customCards||[],window.customCards.push({type:"opensprinkler-card",name:"Opensprinkler Card",description:"Collect OpenSprinkler status into a card"}),window.customElements.define("opensprinkler-timer-bar-entity-row",Te);let Si=class extends rt{static async getConfigElement(){return document.createElement("opensprinkler-card-editor")}static getStubConfig(){return{}}setConfig(t){var e,i;if(!t)throw new Error("Invalid configuration");this.config=Object.assign(Object.assign({name:"Sprinkler",icon:"mdi:sprinkler-variant",card_line_height:"small",timer_line_height:"medium",popup_line_height:"small"},t),{icons:Object.assign(Object.assign({run_once:"mdi:auto-fix"},t.icons),{station:Object.assign({active:"mdi:water",active_disabled:"mdi:water-off",idle:"mdi:water-outline",idle_disabled:"mdi:water-off-outline"},null===(e=t.icons)||void 0===e?void 0:e.station),program:Object.assign({active:"mdi:timer",active_disabled:"mdi:timer-off",idle:"mdi:timer-outline",idle_disabled:"mdi:timer-off-outline"},null===(i=t.icons)||void 0===i?void 0:i.program)})})}render(){var t;if(!this.config.device)return L`<hui-warning>No device specified</hui-warning>`;if(this.config.input_number&&!this.config.input_number.entity)return L`<hui-warning>input_number.entity must be defined</hui-warning>`;if(!this.entities)return L``;const e={name:he(this.hass,this._matchingEntities(Ve)[0],this.config.name),icon:this.config.icon,title:!0},i=this._statusEntities(),n=vt({"--opensprinkler-line-height":ai(this.config.card_line_height),"--opensprinkler-timer-height":ai(this.config.timer_line_height)});return L`<ha-card style=${n}>
      <div class="card-content">
        <opensprinkler-generic-entity-row
          .hass=${this.hass} .config=${e}
          .secondaryText=${this._secondaryText()}
          @hass-more-info=${this._moreInfo}
        ></opensprinkler-generic-entity-row>
        <div .style=${i.length?"margin-top: 12px":""}>
          ${wi(i,t=>t.entity_id,t=>this._renderStatus(t))}
        </div>
          ${this.config.card_stations?L`<hui-warning>card_stations has been renamed to extra_entities</hui-warning>`:""}
          ${(null===(t=this.config.extra_entities)||void 0===t?void 0:t.length)?L`<div class="extras">
          ${this.config.input_number?ci(this.config.input_number,this.hass):""}
          ${this._renderExtraEntities()}
        </div>`:""}
      </div>
    </ha-card>
    `}_moreInfo(){this.dialog.showDialog({config:this.config})}shouldUpdate(t){var e,i,n,s;if(!this.config)return!1;if(t.has("config"))return!0;const r=t.get("hass");if(!r)return!0;if(ce(r,this.hass))return!0;for(const{entity_id:t,device_id:n}of null!==(e=this.entities)&&void 0!==e?e:[])if(n===this.config.device&&r.states[t]!==(null===(i=this.hass)||void 0===i?void 0:i.states[t]))return!0;const o=null===(n=this.config.input_number)||void 0===n?void 0:n.entity;return!(!o||r.states[o]===(null===(s=this.hass)||void 0===s?void 0:s.states[o]))}connectedCallback(){super.connectedCallback(),this.hass&&this._subscribe(),this.dialog=new pi,this.dialog.hass=this.hass,this.dialog.entities=this._matchingEntities.bind(this),this.dialog.parent=this,document.body.appendChild(this.dialog)}updated(t){super.updated(t),!this.unsub&&t.has("hass")&&this._subscribe(),t.has("hass")&&(this.dialog.hass=this.hass)}disconnectedCallback(){super.disconnectedCallback(),this.unsub&&this.unsub(),this.unsub=void 0,this.dialog.remove()}_subscribe(){var t;this.unsub=(t=this.hass.connection,je("_entityRegistry",Pe,Le,t,t=>{this.entities=t}))}_matchingEntities(t){if(!this.entities||!this.hass)return[];const e=this.entities.filter(e=>{const i=this.hass.states[e.entity_id];if(i&&!i.attributes.restored)return e.device_id===this.config.device&&t(i)});return e.map(t=>this.hass.states[t.entity_id])}_statusEntities(){const t=this._matchingEntities(Fe);return t.filter(t=>ni(t)||ri(t,t=>this._matchingEntities(t))).concat(t.filter(ei))}_renderStatus(t){if("idle"===t.state)return this._renderBundleMember(t);const e=Ne(Object.assign(Object.assign({icon:this.config.icons.station.idle,active_icon:this.config.icons.station.active},this.config.bars),{type:"timer-bar-entity-row",entity:t.entity_id,name:t.attributes.name}));return L`<opensprinkler-timer-bar-entity-row
      .config=${e} .hass=${this.hass}>
    </opensprinkler-timer-bar-entity-row>`}_renderBundleMember(t){const e=this.config.icons.station[oi(t,t=>this._matchingEntities(t),!0)?"active":"active_disabled"],{bar_width:i,text_width:n,text_min_width:s}=Ne(Object.assign(Object.assign({},this.config.bars),{type:"timer-bar-entity-row"})),r=n&&"auto"!==n?n:s,o=parseFloat(r)?`calc(${i} + ${r})`:i;return L`<opensprinkler-generic-entity-row class="bundle-member" .hass=${this.hass}
        .config=${{entity:t.entity_id,name:si(t),icon:e,hide_dots:!0}} .stateObj=${t}>
      <div class="bundle-status" style=${vt({width:o})}>Bundled</div>
    </opensprinkler-generic-entity-row>`}_renderExtraEntities(){return this.config.extra_entities?this.config.extra_entities.map(t=>{if("string"==typeof t&&!t.includes("."))return L`<div role="heading" class="header">${t}</div>`;const{entity:e,name:i,icon:n}="string"==typeof t?{entity:t}:t;return this.hass.states[e]?(s=this.hass.states[e],Fe(s)||Ze(s)||Je(s)?L`<opensprinkler-control .entity=${this.hass.states[e]}
                   .entities=${t=>this._matchingEntities(t)} .hass=${this.hass}
                   .config=${this.config} .icon=${n}
                   .name=${i&&he(this.hass,this.hass.states[e],i)}
                ></opensprinkler-control>`:ci(t,this.hass)):L`<hui-warning>Entity ${e} not found</hui-warning>`;var s}):""}_secondaryText(){var t;const e=t=>this._matchingEntities(t);if(function(t){return t(Ge).some(t=>"on"===t.state)}(e)){const i=null===(t=e(Xe).find(t=>!0))||void 0===t?void 0:t.state;return"Rain delay"+(i?` ends ${((t,e,i=new Date)=>{const n=(t.getTime()-i.getTime())/1e3,[s,r]=xi.find(([,t,e])=>Math.abs(n)/t<e);return new Intl.RelativeTimeFormat(e.language,{numeric:"auto"}).format(Math.round(n/r),s)})(new Date(i),this.hass.locale)}`:"")}const i=e(Ze).filter(ni).map(si);return ti(e)&&i.splice(0,0,"Once Program"),function(t){return t(Fe).some(t=>99===t.attributes.running_program_id)}(e)&&i.push("Stations Manually"),i.length>0?"Running "+i.join(", "):""}async getCardSize(){return 1+this._statusEntities().length}};Si.styles=[Ie,o`
    .header { margin-top: 8px; }
    .bundle-member { height: var(--opensprinkler-timer-height); }
    .bundle-status { flex-shrink: 0; color: var(--secondary-text-color, #eee); }
  `],t([ct({attribute:!1})],Si.prototype,"hass",void 0),t([ht()],Si.prototype,"config",void 0),t([ht()],Si.prototype,"entities",void 0),t([ht()],Si.prototype,"unsub",void 0),t([ht()],Si.prototype,"dialog",void 0),Si=t([at("opensprinkler-card")],Si);export{Si as OpensprinklerCard};
