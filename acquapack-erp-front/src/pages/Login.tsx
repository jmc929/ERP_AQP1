import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  User,
  Lock,
  Eye,
  EyeOff,
  Loader2,
  Sun,
  Moon,
  ArrowRight,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { API_BASE_URL } from "@/config/api";
import { hasValidSession, setAuthSession } from "@/lib/auth";

const Login = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [documento, setDocumento] = useState("");
  const [password, setPassword] = useState("");
  const [mostrarPassword, setMostrarPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isDark, setIsDark] = useState(() =>
    document.documentElement.classList.contains("dark")
  );

  // Si ya está autenticado (usuario y token JWT), redirigir al dashboard
  useEffect(() => {
    if (hasValidSession()) {
      navigate("/dashboard", { replace: true });
    }
  }, [navigate]);

  const toggleDarkMode = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    if (nextDark) {
      document.documentElement.classList.add("dark");
      localStorage.setItem("theme", "dark");
    } else {
      document.documentElement.classList.remove("dark");
      localStorage.setItem("theme", "light");
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!documento || !password) {
      toast({
        title: "Campos requeridos",
        description: "Por favor ingrese su documento y contraseña",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          documento,
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || data.error || "Error al iniciar sesión");
      }

      // Guardar token JWT e información del usuario
      if (data.token && data.usuario) {
        setAuthSession(data.token, data.usuario);
      } else {
        throw new Error("Respuesta de autenticación incompleta del servidor");
      }

      toast({
        title: "Login exitoso",
        description: `Bienvenido, ${data.usuario?.nombre || documento}`,
      });

      // Redirigir al dashboard
      navigate("/dashboard");
    } catch (error) {
      toast({
        title: "Error al iniciar sesión",
        description: error instanceof Error ? error.message : "Error desconocido",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-background">
      {/* Panel Izquierdo: Escenario limpio de marca con el logo real (.ico) animado */}
      <section className="relative lg:col-span-7 overflow-hidden bg-gradient-to-br from-[#f4faff] via-[#ffffff] to-[#e1f2fd] flex flex-col justify-between p-8 md:p-12 lg:p-16 min-h-[340px] lg:min-h-screen border-b lg:border-b-0 lg:border-r border-[#0070c0]/15">
        {/* Acento superior azul corporativo */}
        <div
          className="pointer-events-none absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-[#005a9c] via-[#0070c0] to-[#0090d0]"
          aria-hidden="true"
        />

        {/* Halo suave detrás del escenario */}
        <div
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 h-[420px] w-[420px] rounded-full bg-[#0080c0]/10 blur-3xl"
          aria-hidden="true"
        />

        {/* Encabezado sutil superior */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0070c0]/10 border border-[#0070c0]/20 text-xs font-semibold tracking-wider text-[#0060a0]">
            SISTEMA ERP INDUSTRIAL
          </div>
          <span className="hidden sm:inline text-xs font-medium text-[#0060a0]/70">
            acquapack.co
          </span>
        </div>

        {/* Centro: Logo real (/favicon.ico) con animación limpia de flotación, sombra y ondas */}
        <div className="relative z-10 my-8 lg:my-0 flex flex-col items-center justify-center text-center">
          <div className="relative flex flex-col items-center justify-center">
            {/* Ondas suaves de agua expandiéndose desde el logo */}
            <div className="relative flex items-center justify-center w-52 h-52 sm:w-64 sm:h-64 lg:w-72 lg:h-72">
              <span
                className="animate-acquapack-ripple absolute inset-8 rounded-full border-2 border-[#0080c0]/35"
                style={{ animationDelay: "0s" }}
                aria-hidden="true"
              />
              <span
                className="animate-acquapack-ripple absolute inset-8 rounded-full border-2 border-[#0090d0]/25"
                style={{ animationDelay: "1.3s" }}
                aria-hidden="true"
              />
              <span
                className="animate-acquapack-ripple absolute inset-8 rounded-full border border-[#0070c0]/20"
                style={{ animationDelay: "2.6s" }}
                aria-hidden="true"
              />

              {/* Logo oficial ACQUAPACK S.A.S. (favicon.ico) flotando con suavidad */}
              <img
                src="/favicon.ico"
                alt="Logo ACQUAPACK S.A.S."
                className="animate-acquapack-float relative z-10 w-36 h-40 sm:w-44 sm:h-48 lg:w-52 lg:h-56 object-contain drop-shadow-[0_18px_28px_rgba(0,112,192,0.28)] select-none"
              />
            </div>

            {/* Sombra dinámica en el piso sincronizada con la flotación */}
            <div
              className="animate-acquapack-shadow -mt-3 h-3.5 w-32 sm:w-36 rounded-full bg-[#0060a0]/30 blur-md"
              aria-hidden="true"
            />
          </div>

          <div className="mt-7 max-w-md space-y-2">
            <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-[#005a9c]">
              ACQUAPACK <span className="font-semibold text-[#0080c0]">S.A.S.</span>
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Mangueras, tubería y sistemas de riego · Gestión integral de producción, talento humano e inventarios.
            </p>
          </div>
        </div>

        {/* Espacio inferior reservado para las olas corporativas */}
        <div className="relative z-10 h-10 sm:h-12" />

        {/* Olas animadas en el azul exacto del logo (#0070c0 / #0090d0 / #005a9c) */}
        <div
          className="pointer-events-none absolute bottom-0 left-0 right-0 h-24 sm:h-28 overflow-hidden"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 1200 120"
            preserveAspectRatio="none"
            className="animate-acquapack-wave w-[114%] h-full opacity-25"
          >
            <path
              d="M0,45 C220,105 420,-5 640,52 C860,108 1040,12 1200,48 L1200,120 L0,120 Z"
              fill="#0090d0"
            />
          </svg>
          <svg
            viewBox="0 0 1200 120"
            preserveAspectRatio="none"
            className="animate-acquapack-wave absolute inset-0 w-[114%] h-full opacity-45"
            style={{ animationDelay: "-3s", animationDuration: "11.5s" }}
          >
            <path
              d="M0,68 C260,18 480,112 740,62 C960,18 1080,90 1200,60 L1200,120 L0,120 Z"
              fill="#0070c0"
            />
          </svg>
          <svg
            viewBox="0 0 1200 120"
            preserveAspectRatio="none"
            className="animate-acquapack-wave absolute inset-0 w-[114%] h-full opacity-85"
            style={{ animationDelay: "-6s", animationDuration: "14s" }}
          >
            <path
              d="M0,88 C280,58 540,114 820,82 C1000,62 1110,98 1200,84 L1200,120 L0,120 Z"
              fill="#005a9c"
            />
          </svg>
        </div>
      </section>

      {/* Panel Derecho: Formulario de Inicio de Sesión */}
      <section className="relative lg:col-span-5 flex flex-col justify-between p-6 sm:p-10 lg:p-12 bg-background">
        {/* Botón de cambio de tema */}
        <div className="flex justify-end">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={toggleDarkMode}
            className="h-9 w-9 rounded-full"
            aria-label="Cambiar tema de color"
          >
            {isDark ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-slate-600" />
            )}
          </Button>
        </div>

        {/* Contenedor centrado del formulario */}
        <div className="w-full max-w-md mx-auto my-auto py-6">
          <div className="mb-8 space-y-2">
            <div className="inline-flex items-center gap-2.5 mb-2">
              <img
                src="/favicon.ico"
                alt="ACQUAPACK S.A.S."
                className="h-9 w-9 object-contain"
              />
              <span className="text-sm font-bold tracking-wider uppercase text-[#0070c0] dark:text-sky-400">
                ACQUAPACK S.A.S.
              </span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
              Iniciar Sesión
            </h2>
            <p className="text-sm text-muted-foreground">
              Ingrese su número de documento y contraseña para acceder al ERP
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="documento" className="text-sm font-medium">
                Documento
              </Label>
              <div className="relative">
                <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="documento"
                  type="text"
                  placeholder="Ingrese su documento"
                  value={documento}
                  onChange={(e) => setDocumento(e.target.value)}
                  className="h-11 pl-10 text-sm md:text-base focus-visible:ring-[#0070c0]"
                  disabled={loading}
                  autoComplete="username"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-sm font-medium">
                Contraseña
              </Label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  id="password"
                  type={mostrarPassword ? "text" : "password"}
                  placeholder="Ingrese su contraseña"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="h-11 pl-10 pr-11 text-sm md:text-base focus-visible:ring-[#0070c0]"
                  disabled={loading}
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  onClick={() => setMostrarPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1"
                  tabIndex={-1}
                  aria-label={mostrarPassword ? "Ocultar contraseña" : "Ver contraseña"}
                >
                  {mostrarPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <Button
              type="submit"
              className="w-full h-11 text-sm md:text-base font-semibold bg-gradient-to-r from-[#0060a0] via-[#0070c0] to-[#0080c0] hover:from-[#005085] hover:via-[#0060a8] hover:to-[#0070b0] text-white shadow-lg shadow-[#0070c0]/25 transition-all"
              disabled={loading}
            >
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Iniciando sesión...
                </span>
              ) : (
                <span className="inline-flex items-center gap-2">
                  Entrar
                  <ArrowRight className="h-4 w-4" />
                </span>
              )}
            </Button>
          </form>
        </div>

        {/* Pie del panel derecho */}
        <div className="text-center text-xs text-muted-foreground pt-4">
          © {new Date().getFullYear()} ACQUAPACK S.A.S. · Todos los derechos reservados
        </div>
      </section>
    </div>
  );
};

export default Login;
