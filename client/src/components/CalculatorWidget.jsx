import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import './CalculatorWidget.css';

export default function CalculatorWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [display, setDisplay] = useState('0');
  const [equation, setEquation] = useState('');
  const [waitingForOperand, setWaitingForOperand] = useState(false);

  const [position, setPosition] = useState({
    x: typeof window !== 'undefined' ? Math.max(12, window.innerWidth - 280) : 0,
    y: 72,
  });
  const [isDragging, setIsDragging] = useState(false);
  const dragOffset = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const onToggle = () => setIsOpen((v) => !v);
    const onOpen = () => setIsOpen(true);
    const onClose = () => setIsOpen(false);
    window.addEventListener('spendly-toggle-calc', onToggle);
    window.addEventListener('spendly-open-calc', onOpen);
    window.addEventListener('spendly-close-calc', onClose);
    return () => {
      window.removeEventListener('spendly-toggle-calc', onToggle);
      window.removeEventListener('spendly-open-calc', onOpen);
      window.removeEventListener('spendly-close-calc', onClose);
    };
  }, []);

  const widget = useRef(null);
  function keepInView({ x, y }) {
    const box = widget.current;
    if (!box) return { x, y };
    return {
      x: Math.max(8, Math.min(x, document.documentElement.clientWidth - box.offsetWidth - 8)),
      y: Math.max(8, Math.min(y, window.innerHeight - box.offsetHeight - 8)),
    };
  }
  useLayoutEffect(() => {
    if (!isOpen) return;
    const resize = () => setPosition(keepInView);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(widget.current);
    window.addEventListener('resize', resize);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', resize);
    };
  }, [isOpen]);

  const handlePointerDown = (e) => {
    setIsDragging(true);
    dragOffset.current = {
      x: e.clientX - position.x,
      y: e.clientY - position.y,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e) => {
    if (!isDragging) return;
    setPosition(
      keepInView({ x: e.clientX - dragOffset.current.x, y: e.clientY - dragOffset.current.y }),
    );
  };

  const handlePointerUp = (e) => {
    setIsDragging(false);
    e.currentTarget.releasePointerCapture(e.pointerId);
  };

  const handleDigit = (digit) => {
    if (waitingForOperand) {
      setDisplay(digit);
      setWaitingForOperand(false);
    } else if (display === '0' || display === 'Error') {
      setDisplay(digit);
    } else {
      setDisplay(display + digit);
    }
  };

  const handleOperator = (op) => {
    if (display === 'Error') return;
    if (waitingForOperand && equation !== '') {
      setEquation(equation.slice(0, -3) + ' ' + op + ' ');
      return;
    }
    setEquation(equation + display + ' ' + op + ' ');
    setWaitingForOperand(true);
  };

  const calculate = () => {
    try {
      if (!equation || waitingForOperand) return;
      const fullEq = equation + display;
      // eslint-disable-next-line no-new-func
      const result = new Function('return ' + fullEq)();
      const rounded = Math.round(result * 100) / 100;
      setDisplay(String(rounded));
      setEquation('');
      setWaitingForOperand(true);
    } catch {
      setDisplay('Error');
      setEquation('');
      setWaitingForOperand(true);
    }
  };

  const clear = () => {
    setDisplay('0');
    setEquation('');
    setWaitingForOperand(false);
  };

  const handleDel = () => {
    if (waitingForOperand) setWaitingForOperand(false);
    if (display.length > 1) setDisplay(display.slice(0, -1));
    else setDisplay('0');
  };

  if (!isOpen) return null;

  return (
    <div
      ref={widget}
      className="calc-widget"
      style={{
        transform: `translate(${position.x}px, ${position.y}px)`,
        transition: isDragging ? 'none' : 'transform 0.1s ease',
      }}
      role="dialog"
      aria-label="Calculator"
    >
      <div className="calc-top-bar">
        <div
          className="calc-drag-handle"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          title="Drag to move"
        >
          <div className="calc-drag-indicator" />
        </div>
        <button
          type="button"
          className="calc-close-btn"
          aria-label="Close calculator"
          onClick={() => setIsOpen(false)}
        >
          ×
        </button>
      </div>
      <div className="calc-screen">
        <div className="calc-equation">{equation}</div>
        <div className="calc-display">{display}</div>
      </div>
      <div className="calc-pad">
        <button type="button" className="calc-btn calc-btn-act" onClick={clear}>
          C
        </button>
        <button type="button" className="calc-btn calc-btn-act" onClick={handleDel}>
          DEL
        </button>
        <button type="button" className="calc-btn calc-btn-op" onClick={() => handleOperator('/')}>
          /
        </button>
        <button type="button" className="calc-btn calc-btn-op" onClick={() => handleOperator('*')}>
          *
        </button>

        <button type="button" className="calc-btn" onClick={() => handleDigit('7')}>
          7
        </button>
        <button type="button" className="calc-btn" onClick={() => handleDigit('8')}>
          8
        </button>
        <button type="button" className="calc-btn" onClick={() => handleDigit('9')}>
          9
        </button>
        <button type="button" className="calc-btn calc-btn-op" onClick={() => handleOperator('-')}>
          -
        </button>

        <button type="button" className="calc-btn" onClick={() => handleDigit('4')}>
          4
        </button>
        <button type="button" className="calc-btn" onClick={() => handleDigit('5')}>
          5
        </button>
        <button type="button" className="calc-btn" onClick={() => handleDigit('6')}>
          6
        </button>
        <button type="button" className="calc-btn calc-btn-op" onClick={() => handleOperator('+')}>
          +
        </button>

        <button type="button" className="calc-btn" onClick={() => handleDigit('1')}>
          1
        </button>
        <button type="button" className="calc-btn" onClick={() => handleDigit('2')}>
          2
        </button>
        <button type="button" className="calc-btn" onClick={() => handleDigit('3')}>
          3
        </button>
        <button type="button" className="calc-btn calc-btn-eq" onClick={calculate}>
          =
        </button>

        <button type="button" className="calc-btn calc-btn-zero" onClick={() => handleDigit('0')}>
          0
        </button>
        <button type="button" className="calc-btn" onClick={() => handleDigit('.')}>
          .
        </button>
      </div>
    </div>
  );
}
