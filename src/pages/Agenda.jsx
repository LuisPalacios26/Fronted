import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, CalendarCheck } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { dashboard } from '../api';
import { Async, PageHeader, Empty } from '../components/ui';
import { AgendaItem } from '../components/CourseCard';
import { MESES_LARGOS, toDateStr, toTs, parseTs, fmtHora } from '../utils/format';

const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export default function Agenda() {
  const hoy = new Date();
  const [mes, setMes] = useState(new Date(hoy.getFullYear(), hoy.getMonth(), 1));
  const [diaSel, setDiaSel] = useState(toDateStr(hoy));

  const desde = new Date(mes.getFullYear(), mes.getMonth(), 1);
  const offset = (desde.getDay() + 6) % 7;
  const inicioGrid = new Date(desde);
  inicioGrid.setDate(desde.getDate() - offset);
  const finGrid = new Date(inicioGrid);
  finGrid.setDate(inicioGrid.getDate() + 41);
  finGrid.setHours(23, 59, 59);

  const st = useApi(() => dashboard.agenda({ desde: toTs(inicioGrid), hasta: toTs(finGrid) }), [mes.getTime()]);

  const dias = useMemo(() => Array.from({ length: 42 }, (_, i) => {
    const d = new Date(inicioGrid);
    d.setDate(inicioGrid.getDate() + i);
    return d;
  }), [mes.getTime()]); // eslint-disable-line react-hooks/exhaustive-deps

  const porDia = useMemo(() => (st.data || []).reduce((acc, it) => {
    (acc[it.fecha.slice(0, 10)] ||= []).push(it);
    return acc;
  }, {}), [st.data]);

  const mover = (n) => setMes(new Date(mes.getFullYear(), mes.getMonth() + n, 1));
  const delDia = porDia[diaSel] || [];

  return (
    <>
      <PageHeader titulo="Agenda" subtitulo="Fechas límite de tareas, evaluaciones y clases en vivo de tus cursos" />
      <div className="layout-main-side">
        <div className="card">
          <div className="card-header">
            <div className="row">
              <button className="icon-btn" onClick={() => mover(-1)} aria-label="Mes anterior"><ChevronLeft size={18} /></button>
              <h3 style={{ minWidth: 150, textAlign: 'center' }}>{MESES_LARGOS[mes.getMonth()]} {mes.getFullYear()}</h3>
              <button className="icon-btn" onClick={() => mover(1)} aria-label="Mes siguiente"><ChevronRight size={18} /></button>
              <button className="btn btn-sm" onClick={() => { setMes(new Date(hoy.getFullYear(), hoy.getMonth(), 1)); setDiaSel(toDateStr(hoy)); }}>Hoy</button>
            </div>
            <div className="legend">
              <span><i style={{ background: '#f59e0b' }} /> Tarea</span>
              <span><i style={{ background: '#7c3aed' }} /> Evaluación</span>
              <span><i style={{ background: '#1d63c9' }} /> Clase en vivo</span>
            </div>
          </div>
          <div className="cal">
            {DIAS.map((d) => <div key={d} className="cal-head">{d}</div>)}
            {dias.map((d) => {
              const k = toDateStr(d);
              const items = porDia[k] || [];
              const cls = ['cal-day', d.getMonth() !== mes.getMonth() && 'other', k === toDateStr(hoy) && 'today'].filter(Boolean).join(' ');
              return (
                <div key={k} className={cls} onClick={() => setDiaSel(k)} style={{ cursor: 'pointer', outline: k === diaSel ? '2px solid var(--primary)' : 'none', outlineOffset: -2 }}>
                  <span className="cal-num">{d.getDate()}</span>
                  {items.slice(0, 3).map((it) => (
                    <Link key={`${it.tipo}-${it.id}`} to={it.enlace} className={`cal-ev ${it.tipo} ${it.completado ? 'done' : ''}`} title={`${it.titulo} — ${it.curso}`} onClick={(e) => e.stopPropagation()}>
                      {fmtHora(it.fecha)} {it.titulo}
                    </Link>
                  ))}
                  {items.length > 3 && <span className="small muted">+{items.length - 3} más</span>}
                </div>
              );
            })}
          </div>
        </div>
        <div className="card">
          <div className="card-header"><h3>{parseTs(diaSel).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })}</h3></div>
          <Async state={st}>
            {() => delDia.length ? delDia.map((it) => <AgendaItem key={`${it.tipo}-${it.id}`} item={it} />) : <Empty icon={CalendarCheck} titulo="Sin actividades" texto="No hay entregas, evaluaciones ni clases este día." />}
          </Async>
        </div>
      </div>
    </>
  );
}
