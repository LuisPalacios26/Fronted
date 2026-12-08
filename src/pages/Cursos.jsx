import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, Search, BookOpen } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useApi, useAccion } from '../hooks/useApi';
import { cursos as apiCursos } from '../api';
import { Async, PageHeader, Empty, Modal, Field } from '../components/ui';
import { CourseCard } from '../components/CourseCard';

function UnirseModal({ onClose, onOk }) {
  const toast = useToast();
  const [codigo, setCodigo] = useState('');
  const [ejecutar, enviando] = useAccion(toast);
  const enviar = async (e) => {
    e.preventDefault();
    const r = await ejecutar(() => apiCursos.unirse(codigo), '¡Te uniste al curso!');
    if (r) onOk(r.curso_id);
  };
  return (
    <Modal titulo="Unirse a un curso" onClose={onClose} ancho={420}
      footer={<><button className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-primary" form="f-unirse" disabled={enviando || !codigo}>Unirme</button></>}>
      <form id="f-unirse" className="form" onSubmit={enviar}>
        <p className="muted small">Ingresa el código de acceso que te compartió tu docente.</p>
        <Field label="Código de acceso">
          <input className="input" value={codigo} onChange={(e) => setCodigo(e.target.value.toUpperCase())} placeholder="Ej: MKT-26A" autoFocus />
        </Field>
        <p className="muted small">Prueba con <span className="code-pill">MKT-26A</span> (Marketing Estratégico).</p>
      </form>
    </Modal>
  );
}

export default function Cursos() {
  const { usuario, esEstudiante } = useAuth();
  const navigate = useNavigate();
  const st = useApi(() => apiCursos.misCursos(), []);
  const [q, setQ] = useState('');
  const [periodo, setPeriodo] = useState('');
  const [unirse, setUnirse] = useState(false);

  const periodos = useMemo(() => [...new Set((st.data || []).map((c) => c.periodo.codigo))], [st.data]);

  return (
    <>
      <PageHeader titulo={esEstudiante ? 'Mis cursos' : usuario.rol === 'DOCENTE' ? 'Cursos que dicto' : 'Todos los cursos'} subtitulo="Aulas virtuales organizadas por periodo académico">
        {esEstudiante && <button className="btn btn-primary" onClick={() => setUnirse(true)}><KeyRound size={16} /> Unirse con código</button>}
      </PageHeader>

      <div className="toolbar">
        <div className="input-icon">
          <Search size={16} />
          <input className="input" placeholder="Buscar por asignatura, código o docente…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="select" value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
          <option value="">Todos los periodos</option>
          {periodos.map((p) => <option key={p}>{p}</option>)}
        </select>
      </div>

      <Async state={st}>
        {(lista) => {
          const s = q.toLowerCase();
          const filtrados = lista.filter((c) => (!periodo || c.periodo.codigo === periodo) &&
            (!s || [c.asignatura.nombre, c.asignatura.codigo, c.docente.nombre_completo].some((v) => v.toLowerCase().includes(s))));
          if (!filtrados.length) return <div className="card"><Empty icon={BookOpen} titulo="No se encontraron cursos" texto="Ajusta los filtros de búsqueda." /></div>;
          const grupos = filtrados.reduce((acc, c) => {
            (acc[c.periodo.codigo] ||= { periodo: c.periodo, cursos: [] }).cursos.push(c);
            return acc;
          }, {});
          return Object.values(grupos).map((g) => (
            <section key={g.periodo.codigo}>
              <div className="section-title">
                <h2>{g.periodo.nombre} {g.periodo.es_actual && <span className="badge badge-success">Actual</span>}</h2>
                <span className="muted small">{g.cursos.length} curso(s)</span>
              </div>
              <div className="grid grid-cards">{g.cursos.map((c) => <CourseCard key={c.id} curso={c} />)}</div>
            </section>
          ));
        }}
      </Async>

      {unirse && <UnirseModal onClose={() => setUnirse(false)} onOk={(id) => { setUnirse(false); navigate(`/cursos/${id}`); }} />}
    </>
  );
}
