import { useNavigate } from "react-router-dom";
import { ArrowLeft, Wrench, Droplets, HardHat } from "lucide-react";
import PageContainer from "@/components/PageContainer";
import PageTitle from "@/components/PageTitle";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

interface ModuloEnConstruccionProps {
  titulo: string;
  descripcion: string;
  moduloPadreNombre?: string;
  moduloPadreId?: string | null;
}

const ModuloEnConstruccion = ({
  titulo,
  descripcion,
  moduloPadreNombre = "Gestión Humana",
  moduloPadreId = "gestion-humana",
}: ModuloEnConstruccionProps) => {
  const navigate = useNavigate();

  return (
    <PageContainer>
      <div className="flex items-center justify-between flex-wrap gap-3 mb-2">
        <PageTitle title={titulo} />
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            navigate("/dashboard", { state: { selectedModule: moduloPadreId } })
          }
          className="flex items-center gap-2"
        >
          <ArrowLeft className="h-4 w-4" />
          Volver a {moduloPadreNombre}
        </Button>
      </div>

      <Card className="overflow-hidden border-2 border-dashed border-amber-400/70 dark:border-amber-500/50 shadow-sm">
        {/* Franja superior estilo obra */}
        <div
          className="h-3 w-full"
          style={{
            backgroundImage:
              "repeating-linear-gradient(-45deg, #f59e0b 0px, #f59e0b 14px, #1f2937 14px, #1f2937 28px)",
          }}
        />

        <CardContent className="p-6 md:p-10 flex flex-col items-center text-center space-y-6">
          {/* Badge de estado */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-100 text-amber-900 dark:bg-amber-950/70 dark:text-amber-200 border border-amber-300 dark:border-amber-700 text-xs font-semibold uppercase tracking-wide">
            <HardHat className="h-4 w-4" />
            Módulo en construcción · Próximamente
          </div>

          {/* Ilustración SVG temática Acquapack: manguera de riego, aspersor, válvula y cono de obra */}
          <div className="w-full max-w-md mx-auto">
            <svg
              viewBox="0 0 420 230"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              className="w-full h-auto drop-shadow-sm"
              role="img"
              aria-label="Ilustración de manguera de riego y obra en construcción"
            >
              {/* Fondo suave de cielo/suelo */}
              <rect
                x="10"
                y="12"
                width="400"
                height="206"
                rx="18"
                className="fill-sky-50 dark:fill-slate-900/70"
              />
              {/* Franja de suelo/tierra fértil */}
              <path
                d="M10 176 C 110 165, 290 165, 410 176 L 410 200 C 410 210, 402 218, 392 218 L 28 218 C 18 218, 10 210, 10 200 Z"
                className="fill-emerald-100 dark:fill-emerald-950/60"
              />
              <path
                d="M10 186 C 130 178, 280 178, 410 186"
                className="stroke-emerald-400/60 dark:stroke-emerald-700/60"
                strokeWidth="2"
                strokeDasharray="6 6"
              />

              {/* Rollo de manguera principal (polietileno / riego azul-cian Acquapack) */}
              <g>
                <ellipse
                  cx="118"
                  cy="168"
                  rx="58"
                  ry="16"
                  stroke="#0369a1"
                  strokeWidth="12"
                  fill="none"
                />
                <ellipse
                  cx="118"
                  cy="154"
                  rx="54"
                  ry="15"
                  stroke="#0284c7"
                  strokeWidth="12"
                  fill="none"
                />
                <ellipse
                  cx="118"
                  cy="140"
                  rx="49"
                  ry="14"
                  stroke="#0ea5e9"
                  strokeWidth="11"
                  fill="none"
                />
                {/* Brillo en la manguera */}
                <path
                  d="M78 135 C 95 126, 140 126, 158 135"
                  stroke="#bae6fd"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </g>

              {/* Tramo de manguera extendida hacia el acople y aspersor */}
              <path
                d="M 164 166 C 195 166, 200 186, 232 182 C 260 179, 268 156, 294 156"
                stroke="#0284c7"
                strokeWidth="11"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M 164 166 C 195 166, 200 186, 232 182 C 260 179, 268 156, 294 156"
                stroke="#38bdf8"
                strokeWidth="3"
                strokeLinecap="round"
                strokeDasharray="10 12"
                fill="none"
              />

              {/* Válvula / acople amarillo de obra en medio de la manguera */}
              <g transform="translate(218, 169)">
                <rect
                  x="0"
                  y="3"
                  width="24"
                  height="16"
                  rx="4"
                  fill="#f59e0b"
                  stroke="#b45309"
                  strokeWidth="2"
                />
                <rect x="9" y="-6" width="6" height="10" rx="2" fill="#d97706" />
                <rect
                  x="1"
                  y="-9"
                  width="22"
                  height="5"
                  rx="2.5"
                  fill="#ef4444"
                  stroke="#991b1b"
                  strokeWidth="1.5"
                />
              </g>

              {/* Aspersor / cabezal de sistema de riego */}
              <g transform="translate(292, 114)">
                {/* Estaca y cuerpo del aspersor */}
                <rect
                  x="6"
                  y="34"
                  width="12"
                  height="38"
                  rx="3"
                  fill="#334155"
                  stroke="#0f172a"
                  strokeWidth="2"
                />
                <rect
                  x="2"
                  y="24"
                  width="20"
                  height="12"
                  rx="3"
                  fill="#f59e0b"
                  stroke="#b45309"
                  strokeWidth="2"
                />
                {/* Brazo y boquilla */}
                <path
                  d="M-6 20 L 28 16"
                  stroke="#475569"
                  strokeWidth="5"
                  strokeLinecap="round"
                />
                <circle cx="12" cy="18" r="5" fill="#0ea5e9" stroke="#0369a1" strokeWidth="2" />
              </g>

              {/* Chorros y gotas de agua animadas saliendo del aspersor */}
              <g className="animate-pulse">
                <path
                  d="M 294 128 Q 258 84 226 106"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray="5 6"
                  fill="none"
                />
                <path
                  d="M 304 122 Q 304 68 304 52"
                  stroke="#0ea5e9"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray="5 6"
                  fill="none"
                />
                <path
                  d="M 314 128 Q 350 84 378 108"
                  stroke="#38bdf8"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeDasharray="5 6"
                  fill="none"
                />
                {/* Gotitas */}
                <circle cx="235" cy="96" r="3.5" fill="#38bdf8" />
                <circle cx="255" cy="76" r="3" fill="#0ea5e9" />
                <circle cx="304" cy="44" r="4" fill="#0284c7" />
                <circle cx="344" cy="78" r="3.5" fill="#0ea5e9" />
                <circle cx="370" cy="98" r="3" fill="#38bdf8" />
              </g>

              {/* Plantitas regadas creciendo a la derecha */}
              <g transform="translate(342, 162)">
                <path
                  d="M12 22 C 12 10, 4 6, 0 2 C 8 2, 14 7, 14 15"
                  fill="#10b981"
                />
                <path
                  d="M14 22 C 14 9, 24 4, 30 0 C 26 9, 21 15, 14 17"
                  fill="#059669"
                />
                <line
                  x1="13"
                  y1="14"
                  x2="13"
                  y2="24"
                  stroke="#047857"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
              </g>

              {/* Cono de construcción a la izquierda */}
              <g transform="translate(30, 126)">
                <rect x="0" y="48" width="44" height="8" rx="3" fill="#ea580c" />
                <path d="M8 48 L 19 4 L 25 4 L 36 48 Z" fill="#f97316" />
                <path d="M14 24 L 30 24 L 32 32 L 12 32 Z" fill="#ffffff" />
                <path d="M17 13 L 27 13 L 28.5 19 L 15.5 19 Z" fill="#ffffff" />
              </g>

              {/* Casco de construcción sobre el rollo de manguera */}
              <g transform="translate(92, 82)">
                <path
                  d="M8 32 C 8 12, 46 12, 46 32 Z"
                  fill="#facc15"
                  stroke="#ca8a04"
                  strokeWidth="2.5"
                />
                <rect
                  x="23"
                  y="13"
                  width="8"
                  height="19"
                  rx="3"
                  fill="#eab308"
                />
                <rect
                  x="2"
                  y="30"
                  width="50"
                  height="6"
                  rx="3"
                  fill="#f59e0b"
                  stroke="#b45309"
                  strokeWidth="2"
                />
              </g>
            </svg>
          </div>

          {/* Mensaje principal */}
          <div className="max-w-lg space-y-2">
            <h2 className="text-2xl md:text-3xl font-bold text-foreground">
              ¡Estamos instalando las mangueras de {titulo}!
            </h2>
            <p className="text-muted-foreground text-sm md:text-base leading-relaxed">
              {descripcion}
            </p>
            <p className="text-xs md:text-sm text-sky-700 dark:text-sky-300 font-medium flex items-center justify-center gap-2 pt-2">
              <Droplets className="h-4 w-4 shrink-0" />
              Calibrando la presión del sistema de riego para abrir este módulo muy pronto.
            </p>
          </div>

          {/* Acciones */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Button
              onClick={() =>
                navigate("/dashboard", { state: { selectedModule: moduloPadreId } })
              }
              className="flex items-center gap-2"
            >
              <ArrowLeft className="h-4 w-4" />
              Regresar a {moduloPadreNombre}
            </Button>
            <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground px-3 py-2 rounded-md bg-muted">
              <Wrench className="h-3.5 w-3.5" />
              ACQUAPACK S.A.S. · En desarrollo
            </div>
          </div>
        </CardContent>
      </Card>
    </PageContainer>
  );
};

export default ModuloEnConstruccion;
