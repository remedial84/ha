function t(t,e,i,s){var o,r=arguments.length,n=r<3?e:null===s?s=Object.getOwnPropertyDescriptor(e,i):s;if("object"==typeof Reflect&&"function"==typeof Reflect.decorate)n=Reflect.decorate(t,e,i,s);else for(var a=t.length-1;a>=0;a--)(o=t[a])&&(n=(r<3?o(n):r>3?o(e,i,n):o(e,i))||n);return r>3&&n&&Object.defineProperty(e,i,n),n}"function"==typeof SuppressedError&&SuppressedError;
/**
 * @license
 * Copyright 2019 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const e=window,i=e.ShadowRoot&&(void 0===e.ShadyCSS||e.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,s=Symbol(),o=new WeakMap;class r{constructor(t,e,i){if(this._$cssResult$=!0,i!==s)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=t,this.t=e}get styleSheet(){let t=this.o;const e=this.t;if(i&&void 0===t){const i=void 0!==e&&1===e.length;i&&(t=o.get(e)),void 0===t&&((this.o=t=new CSSStyleSheet).replaceSync(this.cssText),i&&o.set(e,t))}return t}toString(){return this.cssText}}const n=(t,...e)=>{const i=1===t.length?t[0]:e.reduce((e,i,s)=>e+(t=>{if(!0===t._$cssResult$)return t.cssText;if("number"==typeof t)return t;throw Error("Value passed to 'css' function must be a 'css' function result: "+t+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(i)+t[s+1],t[0]);return new r(i,t,s)},a=i?t=>t:t=>t instanceof CSSStyleSheet?(t=>{let e="";for(const i of t.cssRules)e+=i.cssText;return(t=>new r("string"==typeof t?t:t+"",void 0,s))(e)})(t):t;
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */var l;const d=window,h=d.trustedTypes,c=h?h.emptyScript:"",u=d.reactiveElementPolyfillSupport,p={toAttribute(t,e){switch(e){case Boolean:t=t?c:null;break;case Object:case Array:t=null==t?t:JSON.stringify(t)}return t},fromAttribute(t,e){let i=t;switch(e){case Boolean:i=null!==t;break;case Number:i=null===t?null:Number(t);break;case Object:case Array:try{i=JSON.parse(t)}catch(t){i=null}}return i}},v=(t,e)=>e!==t&&(e==e||t==t),m={attribute:!0,type:String,converter:p,reflect:!1,hasChanged:v},_="finalized";class y extends HTMLElement{constructor(){super(),this._$Ei=new Map,this.isUpdatePending=!1,this.hasUpdated=!1,this._$El=null,this._$Eu()}static addInitializer(t){var e;this.finalize(),(null!==(e=this.h)&&void 0!==e?e:this.h=[]).push(t)}static get observedAttributes(){this.finalize();const t=[];return this.elementProperties.forEach((e,i)=>{const s=this._$Ep(i,e);void 0!==s&&(this._$Ev.set(s,i),t.push(s))}),t}static createProperty(t,e=m){if(e.state&&(e.attribute=!1),this.finalize(),this.elementProperties.set(t,e),!e.noAccessor&&!this.prototype.hasOwnProperty(t)){const i="symbol"==typeof t?Symbol():"__"+t,s=this.getPropertyDescriptor(t,i,e);void 0!==s&&Object.defineProperty(this.prototype,t,s)}}static getPropertyDescriptor(t,e,i){return{get(){return this[e]},set(s){const o=this[t];this[e]=s,this.requestUpdate(t,o,i)},configurable:!0,enumerable:!0}}static getPropertyOptions(t){return this.elementProperties.get(t)||m}static finalize(){if(this.hasOwnProperty(_))return!1;this[_]=!0;const t=Object.getPrototypeOf(this);if(t.finalize(),void 0!==t.h&&(this.h=[...t.h]),this.elementProperties=new Map(t.elementProperties),this._$Ev=new Map,this.hasOwnProperty("properties")){const t=this.properties,e=[...Object.getOwnPropertyNames(t),...Object.getOwnPropertySymbols(t)];for(const i of e)this.createProperty(i,t[i])}return this.elementStyles=this.finalizeStyles(this.styles),!0}static finalizeStyles(t){const e=[];if(Array.isArray(t)){const i=new Set(t.flat(1/0).reverse());for(const t of i)e.unshift(a(t))}else void 0!==t&&e.push(a(t));return e}static _$Ep(t,e){const i=e.attribute;return!1===i?void 0:"string"==typeof i?i:"string"==typeof t?t.toLowerCase():void 0}_$Eu(){var t;this._$E_=new Promise(t=>this.enableUpdating=t),this._$AL=new Map,this._$Eg(),this.requestUpdate(),null===(t=this.constructor.h)||void 0===t||t.forEach(t=>t(this))}addController(t){var e,i;(null!==(e=this._$ES)&&void 0!==e?e:this._$ES=[]).push(t),void 0!==this.renderRoot&&this.isConnected&&(null===(i=t.hostConnected)||void 0===i||i.call(t))}removeController(t){var e;null===(e=this._$ES)||void 0===e||e.splice(this._$ES.indexOf(t)>>>0,1)}_$Eg(){this.constructor.elementProperties.forEach((t,e)=>{this.hasOwnProperty(e)&&(this._$Ei.set(e,this[e]),delete this[e])})}createRenderRoot(){var t;const s=null!==(t=this.shadowRoot)&&void 0!==t?t:this.attachShadow(this.constructor.shadowRootOptions);return((t,s)=>{i?t.adoptedStyleSheets=s.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet):s.forEach(i=>{const s=document.createElement("style"),o=e.litNonce;void 0!==o&&s.setAttribute("nonce",o),s.textContent=i.cssText,t.appendChild(s)})})(s,this.constructor.elementStyles),s}connectedCallback(){var t;void 0===this.renderRoot&&(this.renderRoot=this.createRenderRoot()),this.enableUpdating(!0),null===(t=this._$ES)||void 0===t||t.forEach(t=>{var e;return null===(e=t.hostConnected)||void 0===e?void 0:e.call(t)})}enableUpdating(t){}disconnectedCallback(){var t;null===(t=this._$ES)||void 0===t||t.forEach(t=>{var e;return null===(e=t.hostDisconnected)||void 0===e?void 0:e.call(t)})}attributeChangedCallback(t,e,i){this._$AK(t,i)}_$EO(t,e,i=m){var s;const o=this.constructor._$Ep(t,i);if(void 0!==o&&!0===i.reflect){const r=(void 0!==(null===(s=i.converter)||void 0===s?void 0:s.toAttribute)?i.converter:p).toAttribute(e,i.type);this._$El=t,null==r?this.removeAttribute(o):this.setAttribute(o,r),this._$El=null}}_$AK(t,e){var i;const s=this.constructor,o=s._$Ev.get(t);if(void 0!==o&&this._$El!==o){const t=s.getPropertyOptions(o),r="function"==typeof t.converter?{fromAttribute:t.converter}:void 0!==(null===(i=t.converter)||void 0===i?void 0:i.fromAttribute)?t.converter:p;this._$El=o,this[o]=r.fromAttribute(e,t.type),this._$El=null}}requestUpdate(t,e,i){let s=!0;void 0!==t&&(((i=i||this.constructor.getPropertyOptions(t)).hasChanged||v)(this[t],e)?(this._$AL.has(t)||this._$AL.set(t,e),!0===i.reflect&&this._$El!==t&&(void 0===this._$EC&&(this._$EC=new Map),this._$EC.set(t,i))):s=!1),!this.isUpdatePending&&s&&(this._$E_=this._$Ej())}async _$Ej(){this.isUpdatePending=!0;try{await this._$E_}catch(t){Promise.reject(t)}const t=this.scheduleUpdate();return null!=t&&await t,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){var t;if(!this.isUpdatePending)return;this.hasUpdated,this._$Ei&&(this._$Ei.forEach((t,e)=>this[e]=t),this._$Ei=void 0);let e=!1;const i=this._$AL;try{e=this.shouldUpdate(i),e?(this.willUpdate(i),null===(t=this._$ES)||void 0===t||t.forEach(t=>{var e;return null===(e=t.hostUpdate)||void 0===e?void 0:e.call(t)}),this.update(i)):this._$Ek()}catch(t){throw e=!1,this._$Ek(),t}e&&this._$AE(i)}willUpdate(t){}_$AE(t){var e;null===(e=this._$ES)||void 0===e||e.forEach(t=>{var e;return null===(e=t.hostUpdated)||void 0===e?void 0:e.call(t)}),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(t)),this.updated(t)}_$Ek(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$E_}shouldUpdate(t){return!0}update(t){void 0!==this._$EC&&(this._$EC.forEach((t,e)=>this._$EO(e,this[e],t)),this._$EC=void 0),this._$Ek()}updated(t){}firstUpdated(t){}}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
var g;y[_]=!0,y.elementProperties=new Map,y.elementStyles=[],y.shadowRootOptions={mode:"open"},null==u||u({ReactiveElement:y}),(null!==(l=d.reactiveElementVersions)&&void 0!==l?l:d.reactiveElementVersions=[]).push("1.6.3");const f=window,b=f.trustedTypes,$=b?b.createPolicy("lit-html",{createHTML:t=>t}):void 0,w="$lit$",x=`lit$${(Math.random()+"").slice(9)}$`,A="?"+x,S=`<${A}>`,k=document,E=()=>k.createComment(""),C=t=>null===t||"object"!=typeof t&&"function"!=typeof t,P=Array.isArray,I="[ \t\n\f\r]",T=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,U=/-->/g,O=/>/g,L=RegExp(`>|${I}(?:([^\\s"'>=/]+)(${I}*=${I}*(?:[^ \t\n\f\r"'\`<>=]|("|')|))|$)`,"g"),D=/'/g,B=/"/g,H=/^(?:script|style|textarea|title)$/i,R=(t=>(e,...i)=>({_$litType$:t,strings:e,values:i}))(1),N=Symbol.for("lit-noChange"),j=Symbol.for("lit-nothing"),M=new WeakMap,z=k.createTreeWalker(k,129,null,!1);function K(t,e){if(!Array.isArray(t)||!t.hasOwnProperty("raw"))throw Error("invalid template strings array");return void 0!==$?$.createHTML(e):e}const W=(t,e)=>{const i=t.length-1,s=[];let o,r=2===e?"<svg>":"",n=T;for(let e=0;e<i;e++){const i=t[e];let a,l,d=-1,h=0;for(;h<i.length&&(n.lastIndex=h,l=n.exec(i),null!==l);)h=n.lastIndex,n===T?"!--"===l[1]?n=U:void 0!==l[1]?n=O:void 0!==l[2]?(H.test(l[2])&&(o=RegExp("</"+l[2],"g")),n=L):void 0!==l[3]&&(n=L):n===L?">"===l[0]?(n=null!=o?o:T,d=-1):void 0===l[1]?d=-2:(d=n.lastIndex-l[2].length,a=l[1],n=void 0===l[3]?L:'"'===l[3]?B:D):n===B||n===D?n=L:n===U||n===O?n=T:(n=L,o=void 0);const c=n===L&&t[e+1].startsWith("/>")?" ":"";r+=n===T?i+S:d>=0?(s.push(a),i.slice(0,d)+w+i.slice(d)+x+c):i+x+(-2===d?(s.push(void 0),e):c)}return[K(t,r+(t[i]||"<?>")+(2===e?"</svg>":"")),s]};class V{constructor({strings:t,_$litType$:e},i){let s;this.parts=[];let o=0,r=0;const n=t.length-1,a=this.parts,[l,d]=W(t,e);if(this.el=V.createElement(l,i),z.currentNode=this.el.content,2===e){const t=this.el.content,e=t.firstChild;e.remove(),t.append(...e.childNodes)}for(;null!==(s=z.nextNode())&&a.length<n;){if(1===s.nodeType){if(s.hasAttributes()){const t=[];for(const e of s.getAttributeNames())if(e.endsWith(w)||e.startsWith(x)){const i=d[r++];if(t.push(e),void 0!==i){const t=s.getAttribute(i.toLowerCase()+w).split(x),e=/([.?@])?(.*)/.exec(i);a.push({type:1,index:o,name:e[2],strings:t,ctor:"."===e[1]?Z:"?"===e[1]?X:"@"===e[1]?Y:J})}else a.push({type:6,index:o})}for(const e of t)s.removeAttribute(e)}if(H.test(s.tagName)){const t=s.textContent.split(x),e=t.length-1;if(e>0){s.textContent=b?b.emptyScript:"";for(let i=0;i<e;i++)s.append(t[i],E()),z.nextNode(),a.push({type:2,index:++o});s.append(t[e],E())}}}else if(8===s.nodeType)if(s.data===A)a.push({type:2,index:o});else{let t=-1;for(;-1!==(t=s.data.indexOf(x,t+1));)a.push({type:7,index:o}),t+=x.length-1}o++}}static createElement(t,e){const i=k.createElement("template");return i.innerHTML=t,i}}function q(t,e,i=t,s){var o,r,n,a;if(e===N)return e;let l=void 0!==s?null===(o=i._$Co)||void 0===o?void 0:o[s]:i._$Cl;const d=C(e)?void 0:e._$litDirective$;return(null==l?void 0:l.constructor)!==d&&(null===(r=null==l?void 0:l._$AO)||void 0===r||r.call(l,!1),void 0===d?l=void 0:(l=new d(t),l._$AT(t,i,s)),void 0!==s?(null!==(n=(a=i)._$Co)&&void 0!==n?n:a._$Co=[])[s]=l:i._$Cl=l),void 0!==l&&(e=q(t,l._$AS(t,e.values),l,s)),e}class Q{constructor(t,e){this._$AV=[],this._$AN=void 0,this._$AD=t,this._$AM=e}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(t){var e;const{el:{content:i},parts:s}=this._$AD,o=(null!==(e=null==t?void 0:t.creationScope)&&void 0!==e?e:k).importNode(i,!0);z.currentNode=o;let r=z.nextNode(),n=0,a=0,l=s[0];for(;void 0!==l;){if(n===l.index){let e;2===l.type?e=new F(r,r.nextSibling,this,t):1===l.type?e=new l.ctor(r,l.name,l.strings,this,t):6===l.type&&(e=new tt(r,this,t)),this._$AV.push(e),l=s[++a]}n!==(null==l?void 0:l.index)&&(r=z.nextNode(),n++)}return z.currentNode=k,o}v(t){let e=0;for(const i of this._$AV)void 0!==i&&(void 0!==i.strings?(i._$AI(t,i,e),e+=i.strings.length-2):i._$AI(t[e])),e++}}class F{constructor(t,e,i,s){var o;this.type=2,this._$AH=j,this._$AN=void 0,this._$AA=t,this._$AB=e,this._$AM=i,this.options=s,this._$Cp=null===(o=null==s?void 0:s.isConnected)||void 0===o||o}get _$AU(){var t,e;return null!==(e=null===(t=this._$AM)||void 0===t?void 0:t._$AU)&&void 0!==e?e:this._$Cp}get parentNode(){let t=this._$AA.parentNode;const e=this._$AM;return void 0!==e&&11===(null==t?void 0:t.nodeType)&&(t=e.parentNode),t}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(t,e=this){t=q(this,t,e),C(t)?t===j||null==t||""===t?(this._$AH!==j&&this._$AR(),this._$AH=j):t!==this._$AH&&t!==N&&this._(t):void 0!==t._$litType$?this.g(t):void 0!==t.nodeType?this.$(t):(t=>P(t)||"function"==typeof(null==t?void 0:t[Symbol.iterator]))(t)?this.T(t):this._(t)}k(t){return this._$AA.parentNode.insertBefore(t,this._$AB)}$(t){this._$AH!==t&&(this._$AR(),this._$AH=this.k(t))}_(t){this._$AH!==j&&C(this._$AH)?this._$AA.nextSibling.data=t:this.$(k.createTextNode(t)),this._$AH=t}g(t){var e;const{values:i,_$litType$:s}=t,o="number"==typeof s?this._$AC(t):(void 0===s.el&&(s.el=V.createElement(K(s.h,s.h[0]),this.options)),s);if((null===(e=this._$AH)||void 0===e?void 0:e._$AD)===o)this._$AH.v(i);else{const t=new Q(o,this),e=t.u(this.options);t.v(i),this.$(e),this._$AH=t}}_$AC(t){let e=M.get(t.strings);return void 0===e&&M.set(t.strings,e=new V(t)),e}T(t){P(this._$AH)||(this._$AH=[],this._$AR());const e=this._$AH;let i,s=0;for(const o of t)s===e.length?e.push(i=new F(this.k(E()),this.k(E()),this,this.options)):i=e[s],i._$AI(o),s++;s<e.length&&(this._$AR(i&&i._$AB.nextSibling,s),e.length=s)}_$AR(t=this._$AA.nextSibling,e){var i;for(null===(i=this._$AP)||void 0===i||i.call(this,!1,!0,e);t&&t!==this._$AB;){const e=t.nextSibling;t.remove(),t=e}}setConnected(t){var e;void 0===this._$AM&&(this._$Cp=t,null===(e=this._$AP)||void 0===e||e.call(this,t))}}class J{constructor(t,e,i,s,o){this.type=1,this._$AH=j,this._$AN=void 0,this.element=t,this.name=e,this._$AM=s,this.options=o,i.length>2||""!==i[0]||""!==i[1]?(this._$AH=Array(i.length-1).fill(new String),this.strings=i):this._$AH=j}get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}_$AI(t,e=this,i,s){const o=this.strings;let r=!1;if(void 0===o)t=q(this,t,e,0),r=!C(t)||t!==this._$AH&&t!==N,r&&(this._$AH=t);else{const s=t;let n,a;for(t=o[0],n=0;n<o.length-1;n++)a=q(this,s[i+n],e,n),a===N&&(a=this._$AH[n]),r||(r=!C(a)||a!==this._$AH[n]),a===j?t=j:t!==j&&(t+=(null!=a?a:"")+o[n+1]),this._$AH[n]=a}r&&!s&&this.j(t)}j(t){t===j?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,null!=t?t:"")}}class Z extends J{constructor(){super(...arguments),this.type=3}j(t){this.element[this.name]=t===j?void 0:t}}const G=b?b.emptyScript:"";class X extends J{constructor(){super(...arguments),this.type=4}j(t){t&&t!==j?this.element.setAttribute(this.name,G):this.element.removeAttribute(this.name)}}class Y extends J{constructor(t,e,i,s,o){super(t,e,i,s,o),this.type=5}_$AI(t,e=this){var i;if((t=null!==(i=q(this,t,e,0))&&void 0!==i?i:j)===N)return;const s=this._$AH,o=t===j&&s!==j||t.capture!==s.capture||t.once!==s.once||t.passive!==s.passive,r=t!==j&&(s===j||o);o&&this.element.removeEventListener(this.name,this,s),r&&this.element.addEventListener(this.name,this,t),this._$AH=t}handleEvent(t){var e,i;"function"==typeof this._$AH?this._$AH.call(null!==(i=null===(e=this.options)||void 0===e?void 0:e.host)&&void 0!==i?i:this.element,t):this._$AH.handleEvent(t)}}class tt{constructor(t,e,i){this.element=t,this.type=6,this._$AN=void 0,this._$AM=e,this.options=i}get _$AU(){return this._$AM._$AU}_$AI(t){q(this,t)}}const et=f.litHtmlPolyfillSupport;null==et||et(V,F),(null!==(g=f.litHtmlVersions)&&void 0!==g?g:f.litHtmlVersions=[]).push("2.8.0");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
var it,st;class ot extends y{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){var t,e;const i=super.createRenderRoot();return null!==(t=(e=this.renderOptions).renderBefore)&&void 0!==t||(e.renderBefore=i.firstChild),i}update(t){const e=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(t),this._$Do=((t,e,i)=>{var s,o;const r=null!==(s=null==i?void 0:i.renderBefore)&&void 0!==s?s:e;let n=r._$litPart$;if(void 0===n){const t=null!==(o=null==i?void 0:i.renderBefore)&&void 0!==o?o:null;r._$litPart$=n=new F(e.insertBefore(E(),t),t,void 0,null!=i?i:{})}return n._$AI(t),n})(e,this.renderRoot,this.renderOptions)}connectedCallback(){var t;super.connectedCallback(),null===(t=this._$Do)||void 0===t||t.setConnected(!0)}disconnectedCallback(){var t;super.disconnectedCallback(),null===(t=this._$Do)||void 0===t||t.setConnected(!1)}render(){return N}}ot.finalized=!0,ot._$litElement$=!0,null===(it=globalThis.litElementHydrateSupport)||void 0===it||it.call(globalThis,{LitElement:ot});const rt=globalThis.litElementPolyfillSupport;null==rt||rt({LitElement:ot}),(null!==(st=globalThis.litElementVersions)&&void 0!==st?st:globalThis.litElementVersions=[]).push("3.3.3");
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */
const nt=t=>e=>"function"==typeof e?((t,e)=>(customElements.define(t,e),e))(t,e):((t,e)=>{const{kind:i,elements:s}=e;return{kind:i,elements:s,finisher(e){customElements.define(t,e)}}})(t,e),at=(t,e)=>"method"===e.kind&&e.descriptor&&!("value"in e.descriptor)?{...e,finisher(i){i.createProperty(e.key,t)}}:{kind:"field",key:Symbol(),placement:"own",descriptor:{},originalKey:e.key,initializer(){"function"==typeof e.initializer&&(this[e.key]=e.initializer.call(this))},finisher(i){i.createProperty(e.key,t)}};
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */function lt(t){return(e,i)=>void 0!==i?((t,e,i)=>{e.constructor.createProperty(i,t)})(t,e,i):at(t,e)}
/**
 * @license
 * Copyright 2017 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */function dt(t){return lt({...t,state:!0})}
/**
 * @license
 * Copyright 2021 Google LLC
 * SPDX-License-Identifier: BSD-3-Clause
 */var ht,ct,ut;null===(ht=window.HTMLSlotElement)||void 0===ht||ht.prototype.assignedElements,function(t){t.language="language",t.system="system",t.comma_decimal="comma_decimal",t.decimal_comma="decimal_comma",t.space_comma="space_comma",t.none="none"}(ct||(ct={})),function(t){t.language="language",t.system="system",t.am_pm="12",t.twenty_four="24"}(ut||(ut={}));let pt=class extends ot{constructor(){super(...arguments),this._schema=[{name:"entity",selector:{entity:{domain:"sensor"}}},{name:"title",selector:{text:{}}},{name:"show_version",selector:{boolean:{}}},{type:"grid",name:"",schema:[{name:"show_thumbnail",selector:{boolean:{}}},{name:"show_thumbnail_overlay",selector:{boolean:{}}},{name:"show_thumbnail_border",selector:{boolean:{}}},{name:"show_line_separator",selector:{boolean:{}}},{name:"hide_last_line_separator",selector:{boolean:{}}},{name:"items_container_scrollable",selector:{boolean:{}}}]},{name:"outline_color",selector:{color_rgb:{}}},{name:"visible_items_count",selector:{number:{min:0,mode:"box"}}}],this._computeLabel=t=>({entity:"Entity",title:"Title",show_thumbnail:"Show Thumbnail",show_thumbnail_overlay:"Show Thumbnail Overlay",show_thumbnail_border:"Show Thumbnail Border",show_line_separator:"Show line separator",hide_last_line_separator:"Hide last line separator",items_container_scrollable:"Make container scrollable",visible_items_count:"Number of visible items",outline_color:"Outline Color (optional)",show_version:"Show card version"}[t.name]??t.name)}setConfig(t){this._config=t}render(){return this.hass&&this._config?R`
            <ha-form
                .hass=${this.hass}
                .data=${this._config}
                .schema=${this._schema}
                .computeLabel=${this._computeLabel}
                @value-changed=${this._valueChanged}>
            </ha-form>
        `:R``}_valueChanged(t){this._config&&this.hass&&(this._config=t.detail.value,function(t,e,i,s){s=s||{},i=null==i?{}:i;var o=new Event(e,{bubbles:void 0===s.bubbles||s.bubbles,cancelable:Boolean(s.cancelable),composed:void 0===s.composed||s.composed});o.detail=i,t.dispatchEvent(o)}(this,"config-changed",{config:this._config}))}};t([lt({attribute:!1})],pt.prototype,"hass",void 0),t([dt()],pt.prototype,"_config",void 0),pt=t([nt("kodi-playlist-card-editor")],pt);const vt=n`
    :host {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 16px;
        width: 100%;
    }
    .card-title {
        margin: 0;
        font-size: 1.25rem;
        display: flex;
        align-items: center;
        gap: 8px;
    }
    .kodi-icon {
        color: var(--accent-color);
    }
    .status-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        transition: background 0.3s ease;
    }
    .status-dot.fixed-green {
        background: var(--success-color);
    }
    .status-dot.fixed-orange {
        background: var(--warning-color);
    }
    .status-dot.fixed-red {
        background: var(--error-color);
    }
    .status-dot.flashing-green {
        background: var(--success-color);
        animation: pulse-dot 1s infinite;
    }
    @keyframes pulse-dot {
        0%,
        100% {
            opacity: 1;
        }
        50% {
            opacity: 0.3;
        }
    }
`;let mt=class extends ot{constructor(){super(...arguments),this.title="Kodi Playlist",this.statusState="unavailable"}static get styles(){return[vt]}render(){let t="fixed-green";return"off"===this.statusState||"unavailable"===this.statusState?t="fixed-red":"playing"===this.statusState?t="flashing-green":["paused","stopped"].includes(this.statusState)?t="fixed-green":"idle"===this.statusState&&(t="fixed-orange"),R`
      <h3 class="card-title">
        <ha-icon class="kodi-icon" icon="mdi:kodi"></ha-icon> ${this.title}
      </h3>
      <div class="status-dot ${t}"></div>
    `}};t([lt()],mt.prototype,"title",void 0),t([lt()],mt.prototype,"statusState",void 0),mt=t([nt("kodi-card-header")],mt);const _t=n`
    :host {
        display: block;
    }

    .thumbnail-button {
        position: relative;
        flex-shrink: 0;
        cursor: pointer;
        border-radius: 4px;
        overflow: hidden;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--secondary-background-color);
    }

    .thumbnail-button.disabled {
        cursor: not-allowed;
        opacity: 0.6;
    }

    .thumbnail-button.with-border {
        border: 1px solid var(--outline-color);
    }

    .track-thumb {
        width: 100%;
        height: 100%;
        object-fit: cover;
        border-radius: 4px;
    }

    .thumb-placeholder {
        width: 100%;
        height: 100%;
        display: flex;
        align-items: center;
        justify-content: center;
        background: var(--secondary-background-color);
        border-radius: 4px;
    }

    .play-overlay {
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        display: flex;
        align-items: center;
        justify-content: center;
        background: rgba(0, 0, 0, 0.4);
        opacity: 0;
        transition: opacity 0.2s ease-in-out;
        border-radius: 4px;
    }

    .play-overlay ha-icon {
        --icon-size: 24px;
        color: white;
    }

    .thumbnail-button:not(.disabled):hover .play-overlay {
        opacity: 1;
    }
`,yt="song",gt="music",ft="movie",bt="episode",$t="musicvideo";let wt=class extends ot{constructor(){super(...arguments),this.icon="mdi:music",this.isPlaying=!1,this.showImage=!0,this.showBorder=!1,this.showOverlay=!0,this.outlineColor="var(--divider-color)",this._isLoaded=!1}static get styles(){return[_t]}willUpdate(t){super.willUpdate(t),(t.has("item")||t.has("thumbnailService")||t.has("showImage"))&&this._loadImage()}async _loadImage(){if(this._thumbnailUrl=void 0,this._isLoaded=!1,!this.showImage||!this.item||!this.thumbnailService)return;const t=this.thumbnailService.getThumbnailUrl(this.item);if(!t)return;const e=this.thumbnailService.getFromCache(t);if(e)return this._thumbnailUrl=e,void(this._isLoaded=!0);const i=await this.thumbnailService.load(t);i&&(this._thumbnailUrl=i,this._isLoaded=!0)}_getDimensionStyles(){if(!this.item||!this.item.type)return"width: 60px; height: 60px; aspect-ratio: 1 / 1;";switch(this.item.type){case ft:return"width: 60px; height: 90px; aspect-ratio: 2 / 3;";case bt:case $t:return"width: 106px; height: 60px; aspect-ratio: 16 / 9;";default:return"width: 60px; height: 60px; aspect-ratio: 1 / 1;"}}render(){let t=this._getDimensionStyles();return this.showBorder&&(t+=` --outline-color: ${this.outlineColor};`),R`
      <div
        class="thumbnail-button ${this.isPlaying?"disabled":""} ${this.showBorder?"with-border":""}"
        style="${t}"
        @click="${this._handleClick}"
        title="${this.isPlaying?"Currently playing":"Play"}">

        ${this._isLoaded&&this._thumbnailUrl?R`<img class="track-thumb" src="${this._thumbnailUrl}" alt="Thumbnail" />`:R`<div class="thumb-placeholder"><ha-icon icon="${this.icon}"></ha-icon></div>`}

        ${!this.isPlaying&&this.showOverlay?R`<div class="play-overlay"><ha-icon icon="mdi:play-circle"></ha-icon></div>`:""}
      </div>
    `}_handleClick(){this.isPlaying||this.dispatchEvent(new CustomEvent("play",{bubbles:!0,composed:!0}))}};function xt(t){const e=t.type;return e===yt||e===gt?"mdi:music":e===ft?"mdi:movie":e===bt?"mdi:television":"mdi:play"}t([lt({type:Object})],wt.prototype,"item",void 0),t([lt({type:Object})],wt.prototype,"thumbnailService",void 0),t([lt()],wt.prototype,"icon",void 0),t([lt({type:Boolean})],wt.prototype,"isPlaying",void 0),t([lt({type:Boolean})],wt.prototype,"showImage",void 0),t([lt({type:Boolean})],wt.prototype,"showBorder",void 0),t([lt({type:Boolean})],wt.prototype,"showOverlay",void 0),t([lt()],wt.prototype,"outlineColor",void 0),t([dt()],wt.prototype,"_thumbnailUrl",void 0),t([dt()],wt.prototype,"_isLoaded",void 0),wt=t([nt("kodi-thumbnail-button")],wt);const At=n`
    :host {
        display: block;
    }
    .playlist-item {
        display: flex;
        align-items: center;
        gap: 12px;
        padding: 8px 16px;
        border-bottom: 1px solid transparent;
        transition: all 0.2s ease;
        user-select: none;
    }
    .playlist-item:hover {
        background: var(--secondary-background-color);
    }
    .playlist-item.active {
        background: rgba(3, 169, 244, 0.1);
        border-left: 4px solid var(--accent-color);
        padding-left: 12px;
    }
    .playlist-item.dragging {
        opacity: 0.5;
        background: var(--secondary-background-color);
        border-left: 4px solid var(--warning-color);
        padding-left: calc(12px - 4px);
    }
    .playlist-item.drag-over {
        background: rgba(3, 169, 244, 0.15);
        border-top: 2px solid var(--primary-color);
        padding-top: calc(8px - 2px);
        margin-top: 2px;
    }
    .drag-handle {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 12px;
        height: 32px;
        cursor: grab;
        color: var(--secondary-text-color);
        opacity: 0;
        transition: opacity 0.2s;
        flex-shrink: 0;
    }
    .drag-handle:active {
        cursor: grabbing;
    }
    .playlist-item:not(.active):hover .drag-handle {
        opacity: 1;
    }
    .playlist-item.active .drag-handle {
        display: none;
    }
    .playlist-item.with-separator {
        border-bottom: 1px solid var(--outline-color);
    }
    .track-info {
        display: flex;
        flex-direction: column;
        flex-grow: 1;
        min-width: 0;
    }

    .track-title {
        color: var(--secondary-text-color);
        font-weight: 500;
        font-size: 0.95rem;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .track-genre {
        font-style: italic;
        margin-top: 2px;
        font-size: 0.8rem;
        color: var(--secondary-text-color);
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .track-subtext {
        color: var(--secondary-text-color);
        font-size: 0.8rem;
        margin-top: 2px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .track-duration {
        color: var(--secondary-text-color);
        font-size: 0.8rem;
        font-family: monospace;
        margin-left: 12px;
        flex-shrink: 0;
    }

    .item-action {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 40px;
        margin-left: auto;
    }
    .playing-marker {
        color: var(--accent-color);
        animation: pulse-marker 1.5s infinite;
    }
    .remove-button {
        cursor: pointer;
        background: transparent;
        border: none;
        padding: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        color: var(--secondary-text-color);
        opacity: 0.5;
        border-radius: 4px;
        transition: all 0.2s;
    }
    .remove-button:hover {
        color: var(--error-color);
        background: rgba(255, 0, 0, 0.1);
        transform: scale(1.1);
    }
    @keyframes pulse-marker {
        0%,
        100% {
            transform: scale(1);
            opacity: 1;
        }
        50% {
            transform: scale(1.1);
            opacity: 0.8;
        }
    }
    .remove-button:active {
        transform: scale(0.95);
    }

    .remove-button ha-icon {
        --icon-size: 20px;
    }
`;let St=class extends ot{constructor(){super(...arguments),this.isPlaying=!1,this.isDragging=!1,this.isDragOver=!1,this.showLineSeparator=!1,this.outlineColor="var(--divider-color)",this.showThumbnailBorder=!1,this.showThumbnailImage=!1,this.showThumbnailOverlay=!1}static get styles(){return[At]}render(){xt(this.item);const t=this.item.title||"",e=this.item.genre?function(t){return t?Array.isArray(t)?t.length>0?t.join(", "):"":t:""}(this.item.genre):"",i=function(t){const e=t.type;if(e===yt||e===gt){const e=[];return t.year&&e.push(`(${t.year})`),t.artist&&e.push(Array.isArray(t.artist)?t.artist.join(", "):t.artist),t.album&&e.push(t.album),e.length>0?e.join(" • "):""}if(e===bt)return`${t.showtitle||"Unknown Show"} • S${t.season??"?"}E${t.episode??"?"}`;return""}(this.item),s=["playlist-item",this.isPlaying?"active":"",this.isDragging?"dragging":"",this.isDragOver?"drag-over":"",this.showLineSeparator?"with-separator":""].filter(Boolean).join(" ");return R`
            <div class="${s}" style="--outline-color: ${this.outlineColor||"var(--divider-color)"}">
                ${this.isPlaying?"":R`<div class="drag-handle" title="Drag to reorder"><ha-icon icon="mdi:drag"></ha-icon></div>`}

                <kodi-thumbnail-button
                    .item="${this.item}"
                    .thumbnailService="${this.thumbnailService}"
                    .icon="${xt(this.item)}"
                    .isPlaying="${this.isPlaying}"
                    .showImage="${this.showThumbnailImage}"
                    .showBorder="${this.showThumbnailBorder}"
                    .showOverlay="${this.showThumbnailOverlay}"
                    .outlineColor="${this.outlineColor}"
                    @play="${this._dispatchPlay}">
                </kodi-thumbnail-button>

                <div class="track-info">
                    <div class="track-title">${t}</div>
                    <div class="track-genre">${e}</div>
                    <div class="track-subtext">${i}</div>
                </div>

                ${this.item.duration?R`<span class="track-duration">${o=this.item.duration,!o||isNaN(o)?"":`${Math.floor(o/60)}:${Math.floor(o%60).toString().padStart(2,"0")}`}</span>`:""}

                <div class="item-action">
                    ${this.isPlaying?R`<ha-icon icon="mdi:volume-high" class="playing-marker"></ha-icon>`:R`
                              <div class="remove-button" @click="${this._dispatchRemove}" title="Remove">
                                  <ha-icon icon="mdi:trash-can"></ha-icon>
                              </div>
                          `}
                </div>
            </div>
        `;var o}_dispatchPlay(){this.dispatchEvent(new CustomEvent("play-item",{detail:{index:this.index},bubbles:!0,composed:!0}))}_dispatchRemove(){this.dispatchEvent(new CustomEvent("remove-item",{detail:{index:this.index},bubbles:!0,composed:!0}))}};t([lt({attribute:!1})],St.prototype,"hass",void 0),t([lt({type:Object})],St.prototype,"item",void 0),t([lt({type:Number})],St.prototype,"index",void 0),t([lt()],St.prototype,"cachedThumbnailUrl",void 0),t([lt({type:Boolean})],St.prototype,"isPlaying",void 0),t([lt({type:Boolean})],St.prototype,"isDragging",void 0),t([lt({type:Boolean})],St.prototype,"isDragOver",void 0),t([lt({type:Boolean})],St.prototype,"showLineSeparator",void 0),t([lt({type:String})],St.prototype,"outlineColor",void 0),t([lt({type:Boolean})],St.prototype,"showThumbnailBorder",void 0),t([lt({type:Boolean})],St.prototype,"showThumbnailImage",void 0),t([lt({type:Boolean})],St.prototype,"showThumbnailOverlay",void 0),t([lt({type:Object})],St.prototype,"thumbnailService",void 0),St=t([nt("kodi-playlist-item")],St);class kt{constructor(t,e){this._thumbnailCache=new Map,this._loadingQueue=new Map,this.hass=t,this.kodiEntityId=e}_cleanKodiUrl(t){if("string"!=typeof t)return;let e=t;return e.startsWith("image://http")&&(e=decodeURIComponent(e.replace("image://",""))),e.endsWith("/")&&(e=e.substring(0,e.length-1)),e}getThumbnailUrl(t){const e=t.type,i=t.art?.poster||t.art?.thumb||t.thumbnail,s=this._cleanKodiUrl(i);return e!==yt&&e!==gt||!t.albumid?e===ft||"video"===e||e===$t?s&&s.startsWith("http")?s:this.kodiEntityId?`/api/media_player_proxy/${this.kodiEntityId}/browse_media/movie/${t.id}`:(console.warn("[ThumbnailService] kodiEntityId is undefined, cannot generate the proxy URL for the movie"),""):e===bt&&s&&s.startsWith("http")?s:t.thumbnail?String(t.thumbnail):void 0:`/api/media_player_proxy/${this.kodiEntityId}/browse_media/album/${String(t.albumid)}`}async load(t){if(this._thumbnailCache.has(t))return this._thumbnailCache.get(t);if(this._loadingQueue.has(t))return await this._loadingQueue.get(t);const e=this._performLoad(t);this._loadingQueue.set(t,e);const i=await e;return this._loadingQueue.delete(t),i}async _performLoad(t){try{let e;if(t.startsWith("http"))e=t;else if(t.startsWith("/")){e=await this._loadLocalImageAsBase64(t)??""}else e="";return this._thumbnailCache.set(t,e),e}catch(e){return console.info(`Kodi Playlist: Error while loading thumbnail ${t}`,e),void this._thumbnailCache.set(t,"")}}getFromCache(t){return this._thumbnailCache.get(t)}clearCache(){this._thumbnailCache.clear(),this._loadingQueue.clear()}async _loadLocalImageAsBase64(t){try{const e=await this.hass.fetchWithAuth(t);if(!e.ok)return void console.warn(`Kodi Playlist: HTTP error ${e.status} for ${t}`);const i=await e.blob();return await this._blobToBase64(i)}catch(t){return void console.info("Kodi Playlist: Failed to load the image via proxy",t)}}_blobToBase64(t){return new Promise((e,i)=>{const s=new FileReader;s.onloadend=()=>e(s.result),s.onerror=i,s.readAsDataURL(t)})}}const Et=n`
    :host {
        display: block;
        background: var(--ha-card-background, var(--card-background-color, #ffffff));
        border-radius: var(--ha-card-border-radius, 12px);
        border: 1px solid var(--divider-color);
        overflow: hidden;
    }
    .card-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 16px;
    }

    .playlist-container {
        overflow-y: auto;
    }
    .empty-state {
        display: flex;
        align-items: center;
        justify-content: center;
        flex-direction: column;
        gap: 12px;
        padding: 40px 16px;
        color: var(--secondary-text-color);
        text-align: center;
    }
    .empty-state ha-icon {
        --icon-size: 48px;
        opacity: 0.5;
    }

    .playlist-items-container {
        list-style: none;
        padding: 0;
        margin: 0;
        width: 100%;
        box-sizing: border-box;
        -webkit-overflow-scrolling: touch;
    }

    .playlist-items-container::-webkit-scrollbar {
        width: 6px;
    }
    .playlist-items-container::-webkit-scrollbar-thumb {
        background-color: var(--divider-color);
        border-radius: 3px;
    }

    .version-footer {
        text-align: right;
        font-size: 0.7em;
        color: var(--secondary-text-color);
        padding: 8px;
        opacity: 0.6;
    }
`;let Ct=class extends ot{constructor(){super(...arguments),this._items=[],this._playlistCurrentIndex=-1,this._draggedIndex=-1,this._dragOverIndex=-1,this._isDragging=!1,this._sensorState="unavailable",this._currentTrackId=-1,this._currentTrackType=""}static get styles(){return[Et]}static getConfigElement(){return document.createElement("kodi-playlist-card-editor")}static getStubConfig(){return{entity:"sensor.kodi_playlist",title:"Kodi Playlist",show_thumbnail:!1,show_thumbnail_overlay:!0,show_thumbnail_border:!1,show_line_separator:!0,hide_last_line_separator:!1,outline_color:"white",items_container_scrollable:!1,show_version:!1}}setConfig(t){if(!t||!t.entity)throw new Error("Entity configuration is required");this._config=t}_initializeServices(){this._resolvedEntryId&&this.hass&&(this._thumbnailService||(this._thumbnailService=new kt(this.hass,this._resolvedKodiEntityId)))}willUpdate(t){super.willUpdate(t),(t.has("hass")||t.has("_config"))&&(this._resolveConfig(),this._fetchSensorState(),this._initializeServices())}updated(t){super.updated(t),this._resolvedEntryId&&!this._unsubscribePlaylistListener&&this._subscribePlaylist()}_resolveConfig(){if(!this.hass||!this._config?.entity)return;const t=this.hass.states[this._config.entity];t?.attributes&&(this._resolvedEntryId=t.attributes.config_entry_id,this._resolvedKodiEntityId=t.attributes.kodi_entity_id)}_isItemPlaying(t,e){return-1!==this._currentTrackId?t.id===this._currentTrackId:e===this._playlistCurrentIndex}_fetchSensorState(){if(!this.hass||!this._config?.entity)return void(this._sensorState="unavailable");const t=this.hass.states[this._config.entity];if(t){this._sensorState=t.state;const e=t.attributes?.current_track;e?(this._currentTrackId=e.id??-1,this._currentTrackType=e.type??""):(this._currentTrackId=-1,this._currentTrackType="")}else this._sensorState="unavailable",this._currentTrackId=-1,this._currentTrackType=""}connectedCallback(){super.connectedCallback(),this._subscribePlaylist()}disconnectedCallback(){super.disconnectedCallback(),this._unsubscribePlaylistListener&&(this._unsubscribePlaylistListener.then(t=>{t()}),this._unsubscribePlaylistListener=void 0)}_subscribePlaylist(){this.hass?.connection&&this._resolvedEntryId?this._unsubscribePlaylistListener=this.hass.connection.subscribeMessage(t=>this._handlePlaylistEvent(t),{type:"kodi_media_sensors/playlist_subscribe",entry_id:this._resolvedEntryId}):console.warn("Kodi card: Subscription deferred (missing IDs)")}_handlePlaylistEvent(t){"playlist_update"===t.type?(this._items=t.items||[],this._playlistCurrentIndex=t.current_index??-1):"kodi_unavailable"===t.type&&(this._items=[],this._playlistCurrentIndex=-1)}_playItem(t){if(t===this._playlistCurrentIndex)return;if(!this.hass?.connection)return void console.error("Kodi card: Cannot play item - missing hass connection");const e=this._items[t];if(!e)return void console.error("Kodi card: Item not found at index",t);const i=e.type;let s,o;if(i===yt||"music"===i)s=e.id,o="songid";else if(i===ft)s=e.id,o="movieid";else if(i===bt)s=e.id,o="episodeid";else{if(i!==$t)return void console.error("Kodi card: Unknown item type:",i);s=e.id,o="musicvideoid"}s&&o?this.hass.connection.sendMessage({type:"kodi_media_sensors/playlist_goto_index",entry_id:this._resolvedEntryId,index:t}):console.error("Kodi card: Cannot determine item_id or item_name for item",e)}_removeItem(t){if(t===this._playlistCurrentIndex)return;if(!this.hass?.connection)return void console.error("Kodi card: Cannot remove item - missing hass connection");if(!this._resolvedEntryId)return void console.error("Kodi card: Cannot remove item - missing entry_id");const e={type:"kodi_media_sensors/playlist_remove_item",entry_id:this._resolvedEntryId,index:t};try{this.hass.connection.sendMessage(e)}catch(t){console.error("Error sending message:",t)}}render(){"off"===this._sensorState||"playing"===this._sensorState||["paused","stopped"].includes(this._sensorState)||this._sensorState;const t=this._config?.show_version??!1;return R`
            <div class="card-header">
                <kodi-card-header
                    .title="${this._config?.title??"Kodi Playlist"}"
                    .statusState="${this._sensorState}"></kodi-card-header>
            </div>

            ${"off"==this._sensorState?R`
                      <div class="empty-state">
                          <ha-icon icon="mdi:wifi-off"></ha-icon>
                          <div>Kodi is unavailable</div>
                      </div>
                  `:0===this._items.length?R`
                      <div class="empty-state">
                          <ha-icon icon="mdi:playlist-music"></ha-icon>
                          <div>Empty playlist</div>
                      </div>
                  `:R`
                      <div class="card-content">
                          <ul class="playlist-items-container" style="${this._getContainerStyle()}">
                              ${this._items.map((t,e)=>this._renderPlaylistItem(t,e))}
                          </ul>
                      </div>
                  `}
            ${t?R` <div class="version-footer">Version: ${"5.0.3"}</div> `:""}
        `}_getContainerStyle(){if(!this._config?.items_container_scrollable)return"overflow-y: visible; display: flex; flex-direction: column;";return`\n        overflow-y: auto !important;\n        max-height: ${60*Number(this._config?.visible_items_count||5)}px !important;\n        display: flex;\n        flex-direction: column;\n    `}_renderPlaylistItem(t,e){const i=this._isItemPlaying(t,e);let s=this._config?.show_line_separator;return s&&e+1>=this._items.length&&(s=!this._config?.hide_last_line_separator),R`
            <kodi-playlist-item
                .hass="${this.hass}"
                .item="${t}"
                .index="${e}"
                .thumbnailService="${this._thumbnailService}"
                .isPlaying="${i}"
                .showLineSeparator="${s}"
                .isDragging="${this._draggedIndex===e}"
                .isDragOver="${this._dragOverIndex===e}"
                .outlineColor="${o=this._config?.outline_color||"var(--divider-color)",o?Array.isArray(o)?`rgb(${o.join(",")})`:o:"var(--divider-color)"}"
                .showThumbnailBorder="${this._config?.show_thumbnail_border??!1}"
                .showThumbnailImage="${this._config?.show_thumbnail??!0}"
                .showThumbnailOverlay="${this._config?.show_thumbnail_overlay??!0}"
                draggable="${!i}"
                @dragstart="${t=>this._handleDragStart(t,e)}"
                @dragover="${t=>this._handleDragOver(t,e)}"
                @dragleave="${()=>this._handleDragLeave()}"
                @drop="${t=>this._handleDrop(t,e)}"
                @play-item="${t=>this._playItem(t.detail.index)}"
                @remove-item="${t=>this._removeItem(t.detail.index)}">
            </kodi-playlist-item>
        `;var o}_handleDragStart(t,e){this._draggedIndex=e,this._isDragging=!0,t.dataTransfer&&(t.dataTransfer.effectAllowed="move",t.dataTransfer.setData("text/plain",e.toString())),this.requestUpdate()}_handleDragOver(t,e){t.preventDefault(),t.dataTransfer&&(t.dataTransfer.dropEffect="move"),this._dragOverIndex=e,this.requestUpdate()}_handleDragLeave(){this._dragOverIndex=-1,this.requestUpdate()}_handleDrop(t,e){t.preventDefault(),t.stopPropagation();const i=this._draggedIndex;if(this._draggedIndex=-1,this._dragOverIndex=-1,this._isDragging=!1,-1!==i&&i!==e){if(i===this._playlistCurrentIndex)return console.warn("Cannot reorder currently playing item"),void this.requestUpdate();this._reorderPlaylist(i,e),this.requestUpdate()}else this.requestUpdate()}_reorderPlaylist(t,e){this.hass?.connection&&this._resolvedEntryId?this.hass.connection.sendMessage({type:"kodi_media_sensors/playlist_reorder",entry_id:this._resolvedEntryId,from_index:t,to_index:e}):console.error("Cannot reorder: missing connection or entry_id")}};t([lt({attribute:!1})],Ct.prototype,"hass",void 0),t([dt()],Ct.prototype,"_config",void 0),t([dt()],Ct.prototype,"_items",void 0),t([dt()],Ct.prototype,"_playlistCurrentIndex",void 0),t([dt()],Ct.prototype,"_draggedIndex",void 0),t([dt()],Ct.prototype,"_dragOverIndex",void 0),t([dt()],Ct.prototype,"_isDragging",void 0),t([dt()],Ct.prototype,"_resolvedEntryId",void 0),t([dt()],Ct.prototype,"_resolvedKodiEntityId",void 0),t([dt()],Ct.prototype,"_sensorState",void 0),t([dt()],Ct.prototype,"_currentTrackId",void 0),t([dt()],Ct.prototype,"_currentTrackType",void 0),Ct=t([nt("kodi-playlist-card")],Ct);export{Ct as KodiPlaylistCard};
