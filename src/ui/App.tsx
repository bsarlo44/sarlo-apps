import {useEffect,useState} from 'react';
import {openDatabase} from '../storage/database';
import {Repository} from '../storage/repository';
export function App(){const [ready,setReady]=useState(false);const [error,setError]=useState('');useEffect(()=>{let mounted=true;void openDatabase().then(async db=>{const repo=new Repository(db);await repo.init();if(mounted)setReady(true);}).catch(()=>setError('Steward could not open local storage. Your data has not been reset.'));return()=>{mounted=false;};},[]);return <main><h1>Steward</h1><p>{error|| (ready?'A little attention. A life well cared for.':'Opening your private space…')}</p></main>;}
