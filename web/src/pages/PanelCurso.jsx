import { Link, useParams } from 'react-router';
import { EstadoRemoto } from '../components/EstadoRemoto.jsx';
import { PaginaEditor } from '../components/PaginaEditor.jsx';
import { ENLACE } from '../formularios/atributos.js';
import { useFetch } from '../hooks/useFetch.js';
import { obtenerMiCurso } from '../services/cursosInstructor.js';
import { obtenerResumen } from '../services/panel.js';
import { cantidad } from '../utils/formato.js';
import { esIdValido } from '../utils/ids.js';
import NoEncontrada from './NoEncontrada.jsx';

const SIN_DATO = '—';
const SIN_DETENIDOS = 'Ningún estudiante está detenido en una lección.';
const CAJA = 'rounded-lg border border-slate-200 p-4';
const SUBTITULO = 'text-lg font-semibold text-slate-900';

// Un promedio nulo (nadie inscrito o nadie rindió) se muestra como "—", nunca como 0.
function valorONada(valor, sufijo = '') {
  return valor === null || valor === undefined ? SIN_DATO : `${valor}${sufijo}`;
}

function estudiantes(n) {
  return cantidad(n, 'estudiante', 'estudiantes');
}

function Pagina({ cursoId, children }) {
  return (
    <PaginaEditor
      titulo="Panel del curso"
      volverA={`/instructor/cursos/${cursoId}`}
      textoVolver="← Volver al curso"
    >
      {children}
    </PaginaEditor>
  );
}

function Mensaje({ titulo, children }) {
  return (
    <PaginaEditor titulo={titulo} volverA="/instructor/cursos" textoVolver="← Volver a mis cursos">
      <p className="text-slate-600">
        {children}{' '}
        <Link to="/instructor/cursos" className={ENLACE}>
          Ir a mis cursos
        </Link>
      </p>
    </PaginaEditor>
  );
}

function Seccion({ id, titulo, children }) {
  return (
    <section aria-labelledby={id} className={CAJA}>
      <h2 id={id} className={SUBTITULO}>
        {titulo}
      </h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Indicadores({ resumen }) {
  const indicadores = [
    ['Inscritos', resumen.inscritos],
    ['Completaron', resumen.completados],
    ['Progreso promedio', valorONada(resumen.progresoPromedio, ' %')],
    ['Nota promedio', valorONada(resumen.notaPromedio)],
    ['Sin empezar', resumen.sinEmpezar],
  ];
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
      {indicadores.map(([nombre, valor]) => (
        <div key={nombre} className={CAJA}>
          <dt className="text-sm text-slate-600">{nombre}</dt>
          <dd className="mt-1 text-2xl font-bold text-slate-900 tabular-nums">{valor}</dd>
        </div>
      ))}
    </dl>
  );
}

function DondeSeDetienen({ leccion }) {
  return (
    <Seccion id="panel-detienen" titulo="Dónde se detienen">
      {leccion ? (
        <p className="break-words text-slate-700">
          <span className="font-semibold text-slate-900">
            Lección {leccion.orden}: {leccion.titulo}
          </span>{' '}
          — ahí se detienen {estudiantes(leccion.estudiantes)}.
        </p>
      ) : (
        <p className="text-slate-600">{SIN_DETENIDOS}</p>
      )}
    </Seccion>
  );
}

// Cada barra mide lo mismo que su lección respecto de la que más estudiantes tiene; con todas
// en 0 quedan vacías. El número va siempre en texto: la barra sola no lo dice.
function GraficoLecciones({ lecciones }) {
  const maximo = Math.max(0, ...lecciones.map((leccion) => leccion.estudiantes));
  return (
    <Seccion id="panel-lecciones" titulo="Estudiantes detenidos por lección">
      {lecciones.length === 0 ? (
        <p className="text-slate-600">El curso todavía no tiene lecciones.</p>
      ) : (
        <>
          {maximo === 0 && <p className="mb-3 text-slate-600">{SIN_DETENIDOS}</p>}
          <ol className="flex flex-col gap-3">
            {lecciones.map((leccion) => {
              const ancho = maximo > 0 ? (leccion.estudiantes / maximo) * 100 : 0;
              return (
                <li key={leccion.id}>
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                    <span className="min-w-0 break-words text-slate-900">
                      {leccion.orden}. {leccion.titulo}
                    </span>
                    <span className="text-slate-600 tabular-nums">
                      {estudiantes(leccion.estudiantes)}
                    </span>
                  </div>
                  <div
                    aria-hidden="true"
                    className="mt-1 h-3 w-full overflow-hidden rounded-full bg-slate-200"
                  >
                    <div
                      className="h-full rounded-full bg-blue-600"
                      style={{ width: `${ancho}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </Seccion>
  );
}

function TablaCuestionarios({ cuestionarios }) {
  return (
    <Seccion id="panel-cuestionarios" titulo="Cuestionarios">
      {cuestionarios.length === 0 ? (
        <p className="text-slate-600">El curso no tiene cuestionarios.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-slate-600">
              <tr>
                <th scope="col" className="py-2 pr-3 font-medium">
                  Cuestionario
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Rendidos
                </th>
                <th scope="col" className="px-3 py-2 text-right font-medium">
                  Aprobados
                </th>
                <th scope="col" className="py-2 pl-3 text-right font-medium">
                  Nota promedio
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-900">
              {cuestionarios.map((cuestionario) => (
                <tr key={cuestionario.id}>
                  <th scope="row" className="py-2 pr-3 font-normal break-words">
                    {cuestionario.titulo}
                  </th>
                  <td className="px-3 py-2 text-right tabular-nums">{cuestionario.rendidos}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{cuestionario.aprobados}</td>
                  <td className="py-2 pl-3 text-right tabular-nums">
                    {valorONada(cuestionario.notaPromedio)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Seccion>
  );
}

// El resumen no trae el título del curso: se pide el curso en paralelo.
async function cargarPanel(id) {
  const [curso, resumen] = await Promise.all([obtenerMiCurso(id), obtenerResumen(id)]);
  return { curso, resumen };
}

function Panel({ id }) {
  const { datos, error, cargando, recargar } = useFetch(() => cargarPanel(id), [id]);
  const estado = error?.response?.status;

  if (estado === 403) {
    return (
      <Mensaje titulo="Sin permiso">
        Este curso es de otro instructor: no puedes ver su panel.
      </Mensaje>
    );
  }
  if (estado === 404) {
    return (
      <Mensaje titulo="Curso no encontrado">El curso no existe o ya no está disponible.</Mensaje>
    );
  }

  return (
    <Pagina cursoId={id}>
      <EstadoRemoto cargando={cargando} error={error} alReintentar={recargar}>
        {datos && (
          <>
            <p className="-mt-4 text-lg break-words text-slate-700">{datos.curso.titulo}</p>
            <Indicadores resumen={datos.resumen} />
            <DondeSeDetienen leccion={datos.resumen.leccionDondeSeDetienen} />
            <GraficoLecciones lecciones={datos.resumen.lecciones} />
            <TablaCuestionarios cuestionarios={datos.resumen.cuestionarios} />
          </>
        )}
      </EstadoRemoto>
    </Pagina>
  );
}

export default function PanelCurso() {
  const { id } = useParams();

  if (!esIdValido(id)) return <NoEncontrada />;
  return <Panel key={id} id={id} />;
}
