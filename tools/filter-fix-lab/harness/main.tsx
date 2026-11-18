import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import {FilterSelect} from '../../../src/features/commercial-office/FilterSelect'
let respond:()=>void=()=>{}
const repo={options:async(_kind,_search,scope,cursor)=>{if(cursor)return new Promise(resolve=>{respond=()=>resolve({items:[{value:'A2',label:'Anterior fuera de orden'}],has_more:false,cursor:null})});return {items:[{value:scope,label:scope}],has_more:scope==='A',cursor:scope}}}
const noop=()=>{}
export function App(){const[scope,setScope]=useState('A');return <><h1>Ensayo de opciones</h1><button onMouseDown={e=>e.preventDefault()} onClick={()=>setScope('B')}>Cambiar contexto</button><FilterSelect label="Sabor" kind="variant" value="" scope={scope} repo={repo} denied={noop} change={noop}/><button onMouseDown={e=>e.preventDefault()} onClick={()=>respond()}>Responder página anterior</button></>}
createRoot(document.getElementById('root')).render(<App/> )
