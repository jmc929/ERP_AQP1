import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import PageContainer from "@/components/PageContainer";
import PageTitle from "@/components/PageTitle";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { ChevronLeft, Factory, Timer } from "lucide-react";
import { API_BASE_URL } from "@/config/api";
import TextKeyboard from "@/components/TextKeyboard";

interface TipoMaquina {
  id_tipo_maquina: number;
  nombre: string;
  descripcion: string;
}

interface Maquina {
  id_maquina: number;
  id_tipo_maquina: number;
  nombre: string;
  tipo_maquina_nombre: string;
}

type Step = 1 | 2 | 3;

const AgregarParo = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [step, setStep] = useState<Step>(1);
  const [loading, setLoading] = useState(false);

  // Catálogos
  const [tiposMaquina, setTiposMaquina] = useState<TipoMaquina[]>([]);
  const [maquinas, setMaquinas] = useState<Maquina[]>([]);

  // Selección de Formulario
  const [idTipoMaquina, setIdTipoMaquina] = useState<number | null>(null);
  const [nombreTipoMaquina, setNombreTipoMaquina] = useState("");
  const [idMaquina, setIdMaquina] = useState<number | null>(null);
  const [nombreMaquina, setNombreMaquina] = useState("");
  
  const [motivo, setMotivo] = useState("");
  const [hora, setHora] = useState("12");
  const [minuto, setMinuto] = useState("00");
  const [periodo, setPeriodo] = useState("AM");

  // Hora de fin
  const [horaFin, setHoraFin] = useState("12");
  const [minutoFin, setMinutoFin] = useState("00");
  const [periodoFin, setPeriodoFin] = useState("AM");
  
  // Teclado
  const [showKeyboard, setShowKeyboard] = useState(false);

  const convertTo24Hour = (h12: string, m: string, p: string) => {
    let h24 = Number.parseInt(h12, 10);
    if (p === "PM" && h24 < 12) {
      h24 += 12;
    } else if (p === "AM" && h24 === 12) {
      h24 = 0;
    }
    return `${String(h24).padStart(2, "0")}:${m}`;
  };

  const getLocalColombiaTime = () => {
    try {
      const date = new Date();
      const options: Intl.DateTimeFormatOptions = {
        timeZone: "America/Bogota",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
      };
      const formatter = new Intl.DateTimeFormat("en-US", options);
      const timeStr = formatter.format(date);
      const match = timeStr.match(/(\d{1,2}):(\d{2})\s?(AM|PM)/i);
      if (match) {
        return { 
          hours: match[1].padStart(2, "0"), 
          minutes: match[2], 
          period: match[3].toUpperCase() 
        };
      }
      return { hours: "12", minutes: "00", period: "AM" };
    } catch (e) {
      const date = new Date();
      let h = date.getHours();
      const p = h >= 12 ? "PM" : "AM";
      h = h % 12;
      if (h === 0) h = 12;
      return { 
        hours: String(h).padStart(2, "0"), 
        minutes: String(date.getMinutes()).padStart(2, "0"),
        period: p
      };
    }
  };

  // Inicializar catálogos y hora actual de Colombia
  useEffect(() => {
    void cargarTiposMaquina();
    const { hours, minutes, period } = getLocalColombiaTime();
    setHora(hours);
    setMinuto(minutes);
    setPeriodo(period);

    // Inicializar hora de fin al mismo valor
    setHoraFin(hours);
    setMinutoFin(minutes);
    setPeriodoFin(period);
  }, []);

  // Cargar máquinas cuando cambia el tipo
  useEffect(() => {
    if (idTipoMaquina) {
      void cargarMaquinas(idTipoMaquina);
    } else {
      setMaquinas([]);
      setIdMaquina(null);
    }
  }, [idTipoMaquina]);

  const cargarTiposMaquina = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE_URL}/api/configuracion-produccion/tipo-maquina`);
      const data = await response.json();
      if (data.success) {
        setTiposMaquina(data.tiposMaquina || []);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudieron cargar los tipos de máquina",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const cargarMaquinas = async (idTipo: number) => {
    try {
      const response = await fetch(`${API_BASE_URL}/api/produccion/maquinas?id_tipo_maquina=${idTipo}`);
      const data = await response.json();
      if (data.success) {
        setMaquinas(data.maquinas || []);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: "No se pudieron cargar las máquinas",
        variant: "destructive",
      });
    }
  };

  const handleTipoSelect = (idTipo: number, nombreTipo: string) => {
    setIdTipoMaquina(idTipo);
    setNombreTipoMaquina(nombreTipo);
    setStep(2);
  };

  const handleMaquinaSelect = (maquina: Maquina) => {
    setIdMaquina(maquina.id_maquina);
    setNombreMaquina(maquina.nombre);
    setStep(3);
  };

  const handlePrev = () => {
    if (step === 1) {
      navigate("/dashboard");
    } else if (step === 2) {
      setStep(1);
    } else if (step === 3) {
      setStep(2);
    }
  };

  const handleKeyboardInput = (value: string) => {
    setMotivo((prev) => prev + value);
  };

  const handleKeyboardBackspace = () => {
    setMotivo((prev) => prev.slice(0, -1));
  };

  const handleKeyboardClear = () => {
    setMotivo("");
  };

  const handleSubmit = async () => {
    if (!idMaquina) {
      toast({
        title: "Error",
        description: "La máquina es requerida",
        variant: "destructive",
      });
      return;
    }

    if (!motivo.trim()) {
      toast({
        title: "Error",
        description: "El motivo del paro es requerido",
        variant: "destructive",
      });
      return;
    }

    try {
      setLoading(true);
      const hora24 = convertTo24Hour(hora, minuto, periodo);
      const horaFin24 = convertTo24Hour(horaFin, minutoFin, periodoFin);

      const response = await fetch(`${API_BASE_URL}/api/produccion/paros`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          id_maquina: idMaquina,
          motivo: motivo.trim(),
          hora_paro: hora24,
          hora_fin_paro: horaFin24
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || data.error || "Error al guardar el paro de máquina");
      }

      if (data.success) {
        toast({
          title: "Éxito",
          description: "Paro de máquina registrado correctamente",
        });

        // Limpiar formulario y reiniciar
        setMotivo("");
        setIdTipoMaquina(null);
        setNombreTipoMaquina("");
        setIdMaquina(null);
        setNombreMaquina("");
        
        // Resetear a hora actual de Colombia
        const { hours, minutes, period } = getLocalColombiaTime();
        setHora(hours);
        setMinuto(minutes);
        setPeriodo(period);

        setHoraFin(hours);
        setMinutoFin(minutes);
        setPeriodoFin(period);

        setStep(1);
      }
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Error al registrar el paro",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <Card className="w-full max-w-4xl mx-auto">
            <CardHeader>
              <CardTitle className="text-2xl text-center">Seleccione el Tipo de Máquina</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-6">
                {tiposMaquina.map((tipo) => (
                  <Button
                    key={tipo.id_tipo_maquina}
                    variant="outline"
                    size="lg"
                    className="h-32 text-lg font-semibold flex flex-col items-center justify-center gap-2 hover:bg-primary hover:text-primary-foreground transition-colors"
                    onClick={() => handleTipoSelect(tipo.id_tipo_maquina, tipo.nombre)}
                  >
                    <Factory className="h-8 w-8" />
                    {tipo.nombre}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        );

      case 2:
        return (
          <Card className="w-full max-w-4xl mx-auto">
            <CardHeader>
              <CardTitle className="text-xl text-center">Seleccione la Máquina</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mt-4">
                {maquinas.map((maquina) => (
                  <Button
                    key={maquina.id_maquina}
                    variant="outline"
                    size="lg"
                    className="h-24 text-base font-semibold flex flex-col items-center justify-center gap-2 hover:bg-primary hover:text-primary-foreground transition-colors"
                    onClick={() => handleMaquinaSelect(maquina)}
                  >
                    <Factory className="h-6 w-6" />
                    {maquina.nombre}
                  </Button>
                ))}
                {maquinas.length === 0 && (
                  <div className="col-span-full text-center text-muted-foreground py-8">
                    No hay máquinas registradas para este tipo.
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        );

      case 3:
        return (
          <Card className="w-full max-w-2xl mx-auto">
            <CardHeader>
              <CardTitle className="text-xl text-center">Registro de Paro</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="space-y-1">
                <Label className="text-sm font-semibold text-muted-foreground">Máquina Seleccionada</Label>
                <div className="h-11 px-3 bg-muted rounded border flex items-center font-medium text-foreground">
                  {nombreTipoMaquina} - {nombreMaquina}
                </div>
              </div>

              <div className="space-y-1">
                <Label className="text-sm font-semibold">Motivo del Paro</Label>
                <Input
                  type="text"
                  value={motivo}
                  readOnly
                  className="h-12 text-base"
                  onClick={() => setShowKeyboard(true)}
                  placeholder="Toque para ingresar el motivo..."
                />
              </div>

              <div className="space-y-2">
                <Label className="text-sm font-semibold">Hora de Inicio del Paro</Label>
                <div className="flex gap-3 items-end">
                  <div className="flex-1 space-y-1">
                    <Label className="text-xs text-muted-foreground">Hora</Label>
                    <Select value={hora} onValueChange={setHora}>
                      <SelectTrigger className="h-12">
                        <SelectValue placeholder="HH" />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 12 }).map((_, i) => {
                          const val = String(i + 1).padStart(2, "0");
                          return (
                            <SelectItem key={val} value={val}>
                              {val}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="text-xl font-bold pb-2.5">:</div>

                  <div className="flex-1 space-y-1">
                    <Label className="text-xs text-muted-foreground">Minuto</Label>
                    <Select value={minuto} onValueChange={setMinuto}>
                      <SelectTrigger className="h-12">
                        <SelectValue placeholder="MM" />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 60 }).map((_, i) => {
                          const val = String(i).padStart(2, "0");
                          return (
                            <SelectItem key={val} value={val}>
                              {val}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="w-24 space-y-1">
                    <Label className="text-xs text-muted-foreground">Formato</Label>
                    <Select value={periodo} onValueChange={setPeriodo}>
                      <SelectTrigger className="h-12">
                        <SelectValue placeholder="AM/PM" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="AM">AM</SelectItem>
                        <SelectItem value="PM">PM</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              <div className="space-y-2 pt-3 border-t">
                <Label className="text-sm font-semibold text-primary">Hora de Fin del Paro</Label>
                <div className="flex gap-3 items-end">
                  <div className="flex-1 space-y-1">
                    <Label className="text-xs text-muted-foreground">Hora</Label>
                    <Select value={horaFin} onValueChange={setHoraFin}>
                      <SelectTrigger className="h-12">
                        <SelectValue placeholder="HH" />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 12 }).map((_, i) => {
                          const val = String(i + 1).padStart(2, "0");
                          return (
                            <SelectItem key={val} value={val}>
                              {val}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="text-xl font-bold pb-2.5">:</div>

                  <div className="flex-1 space-y-1">
                    <Label className="text-xs text-muted-foreground">Minuto</Label>
                    <Select value={minutoFin} onValueChange={setMinutoFin}>
                      <SelectTrigger className="h-12">
                        <SelectValue placeholder="MM" />
                      </SelectTrigger>
                      <SelectContent>
                        {Array.from({ length: 60 }).map((_, i) => {
                          const val = String(i).padStart(2, "0");
                          return (
                            <SelectItem key={val} value={val}>
                              {val}
                            </SelectItem>
                          );
                        })}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="w-24 space-y-1">
                    <Label className="text-xs text-muted-foreground">Formato</Label>
                    <Select value={periodoFin} onValueChange={setPeriodoFin}>
                      <SelectTrigger className="h-12">
                        <SelectValue placeholder="AM/PM" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="AM">AM</SelectItem>
                        <SelectItem value="PM">PM</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        );

      default:
        return null;
    }
  };

  return (
    <PageContainer>
      <PageTitle title="Agregar Paro de Máquina" />

      <div className="space-y-6 pb-32">
        {/* Indicador de pasos */}
        <div className="flex justify-center gap-2">
          {[1, 2, 3].map((s) => (
            <div
              key={s}
              className={`h-2 w-12 rounded-full ${
                s === step
                  ? "bg-primary"
                  : s < step
                    ? "bg-primary/50"
                    : "bg-muted"
              }`}
            />
          ))}
        </div>

        {/* Contenido */}
        {loading && step === 1 ? (
          <div className="text-center py-12">Cargando...</div>
        ) : (
          renderStep()
        )}

        {/* Botones */}
        <div className="flex justify-between max-w-2xl mx-auto">
          <Button
            variant="outline"
            size="lg"
            onClick={handlePrev}
            className="h-12 px-6"
          >
            <ChevronLeft className="h-5 w-5 mr-2" />
            Anterior
          </Button>

          {step === 3 && (
            <Button
              variant="default"
              size="lg"
              onClick={handleSubmit}
              disabled={loading || !idMaquina || !motivo.trim()}
              className="h-12 px-6"
            >
              {loading ? "Guardando..." : "Guardar Paro"}
            </Button>
          )}
        </div>
      </div>

      {/* Teclado en pantalla */}
      {showKeyboard && (
        <TextKeyboard
          onInput={handleKeyboardInput}
          onClose={() => setShowKeyboard(false)}
          onBackspace={handleKeyboardBackspace}
          onClear={handleKeyboardClear}
          onEnter={() => setShowKeyboard(false)}
          value={motivo}
        />
      )}
    </PageContainer>
  );
};

export default AgregarParo;
