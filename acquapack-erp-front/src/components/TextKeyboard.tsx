import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { X, Delete, CornerDownLeft } from "lucide-react";
import { useState } from "react";

interface TextKeyboardProps {
  onInput: (value: string) => void;
  onClose: () => void;
  onBackspace?: () => void;
  onClear?: () => void;
  onEnter?: () => void;
  value?: string;
  placeholder?: string;
}

const TextKeyboard = ({
  onInput,
  onClose,
  onBackspace,
  onClear,
  onEnter,
  value = "",
  placeholder = "Escribe el motivo..."
}: TextKeyboardProps) => {
  const [isUppercase, setIsUppercase] = useState(true);

  const handleKeyClick = (char: string) => {
    onInput(isUppercase ? char.toUpperCase() : char.toLowerCase());
  };

  const rows = [
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"],
    ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
    ["a", "s", "d", "f", "g", "h", "j", "k", "l", "ñ"],
    ["z", "x", "c", "v", "b", "n", "m", ",", ".", "-"]
  ];

  return (
    <Card className="fixed bottom-0 left-0 right-0 z-50 border-t-2 rounded-t-2xl shadow-2xl bg-background max-w-3xl mx-auto border-border">
      <div className="p-4 space-y-3">
        {/* Header con botón cerrar y visualización del valor */}
        <div className="flex justify-between items-center gap-3">
          <div className="flex-1 min-h-[44px] text-lg font-mono font-medium px-4 py-2 bg-muted rounded border text-left flex items-center justify-between text-foreground">
            <span className={value ? "text-foreground" : "text-muted-foreground"}>
              {value || placeholder}
            </span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="h-10 w-10 shrink-0"
          >
            <X className="h-5 w-5" />
          </Button>
        </div>

        {/* Teclado */}
        <div className="space-y-2">
          {rows.map((row, idx) => (
            <div key={idx} className="flex justify-center gap-1.5">
              {/* Shift Key en fila 3 */}
              {idx === 2 && (
                <Button
                  variant="secondary"
                  className="h-12 w-12 text-xs font-bold"
                  onClick={() => setIsUppercase(!isUppercase)}
                >
                  {isUppercase ? "⬇" : "⬆"}
                </Button>
              )}

              {row.map((char) => {
                const displayChar = isUppercase ? char.toUpperCase() : char.toLowerCase();
                return (
                  <Button
                    key={char}
                    variant="outline"
                    className="h-12 flex-1 min-w-[28px] max-w-[56px] text-base font-semibold p-0"
                    onClick={() => handleKeyClick(displayChar)}
                  >
                    {displayChar}
                  </Button>
                );
              })}

              {/* Backspace en la última fila */}
              {idx === 3 && (
                <Button
                  variant="secondary"
                  className="h-12 w-14 p-0 flex items-center justify-center"
                  onClick={onBackspace}
                >
                  <Delete className="h-5 w-5" />
                </Button>
              )}
            </div>
          ))}
        </div>

        {/* Fila inferior de acciones */}
        <div className="flex gap-2">
          {onClear && (
            <Button
              variant="secondary"
              className="h-12 w-24 text-sm font-semibold shrink-0"
              onClick={onClear}
            >
              Limpiar
            </Button>
          )}
          <Button
            variant="outline"
            className="h-12 flex-1 text-base font-semibold"
            onClick={() => onInput(" ")}
          >
            [ Espacio ]
          </Button>
          {onEnter && (
            <Button
              variant="default"
              className="h-12 w-28 text-sm font-semibold shrink-0 flex items-center justify-center gap-1.5"
              onClick={onEnter}
            >
              <CornerDownLeft className="h-4 w-4" />
              Aceptar
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
};

export default TextKeyboard;
