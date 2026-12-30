'use strict';
const assert = require('node:assert/strict');
// A small tree with only the CSS selector forms used by next.js.
class Element {
  constructor(tag, text='', attrs={}, children=[]) {
    this.tag = tag;
    this.text = text;
    this.attrs = attrs;
    this.children = children;
    for (const child of children) child.parent = this;
  }
  get textContent() {return [this.text,...this.children.map(n => n.textContent)].join(' ')}
  get innerText() {return [this.text,...this.children.filter(n => n.getClientRects().length).map(n => n.innerText)].join(' ')}
  get disabled() {return !!this.attrs.disabled}
  get title() {return this.attrs.title || ''}
  get alt() {return this.attrs.alt || ''}
  get value() {return this.attrs.value || ''}
  get target() {return this.attrs.target || ''}
  get href() {return this.hasAttribute('href') ? new URL(this.attrs.href, this.page.href).href : undefined}
  hasAttribute(name) {return Object.hasOwn(this.attrs,name)}
  getAttribute(name) {return this.hasAttribute(name) ? this.attrs[name] : null}
  getClientRects(){return this.attrs.hidden || this.attrs.display === 'none' || this.parent?.getClientRects().length === 0 ? [] : [{}]}
  matches(selector) {
    if(selector.startsWith('#'))return this.attrs.id === selector.slice(1);
    if(selector.startsWith('.'))return (this.attrs.class || '').split(/\s+/).includes(selector.slice(1));
    const match=/^(\w+)?(?:\[([\w-]+)(?:="?([^"\]]+)"?)?\])?$/.exec(selector);
    assert(match, 'Unsupported selector '+selector);
    const [,tag,attribute,value]=match;
    return (!tag || tag===this.tag) && (!attribute || (this.hasAttribute(attribute) &&
      (value===undefined || this.attrs[attribute]===value)));
  }
  matchAny(selectors) {
    return selectors.split(',').some(selector=>{
      const [right,...ancestors]=selector.trim().split(/\s+/).reverse();
      if(!this.matches(right))return false;
      let node=this;
      for(const a of ancestors){node=node.parent?.closest(a);if(!node)return false}
      return true;
    });
  }
  closest(s){return this.matchAny(s)? this : this.parent?.closest(s) || null}
  *descendants(){for(const n of this.children){yield n;yield* n.descendants()}}
  querySelectorAll(s){return Array.from(this.descendants()).filter(n=>n.matchAny(s))}
  querySelector(s){return this.querySelectorAll(s)[0] || null}
  getElementById(id){return this.querySelector('#'+id)}
}
const node = (...args) => new Element(...args);
const anchor = (name,href,attrs={}) => node('a',name,{href,...attrs});
const control = (name,attrs={}) => node('button',name,attrs);
const modal = (text,...children) => node('div',text,{class:'ui-dialog'},children);
const main = (text,...children) => node('main',text,{},children);
const table = (...children) => node('table','',{},children);
const area = () => node('textarea','',{id:'input_area'});
module.exports = {node,anchor,control,modal,main,table,area,Element};
