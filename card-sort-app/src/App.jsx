import { useState, useEffect } from 'react';
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { useSortable } from '@dnd-kit/sortable';
import { useDroppable } from '@dnd-kit/core';
import { CSS } from '@dnd-kit/utilities';
import html2canvas from 'html2canvas';
import competenciesData from './core_competencies.csv?raw';

// Parse CSV data - properly handle quoted fields
function parseCSV(csv) {
  const lines = csv.trim().split('\n');
  return lines.slice(1).filter(line => line.trim()).map((line, index) => {
    // Parse CSV line with quoted fields
    const regex = /,(?=(?:[^"]*"[^"]*")*[^"]*$)/;
    const values = line.split(regex).map(val => val.replace(/^"|"$/g, '').trim());

    return {
      id: `competency-${index}`,
      competency: values[0],
      cluster: values[1],
      definition: values[2],
      column: 'unsorted'
    };
  });
}

// Sortable Card Component
function SortableCard({ competency }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: competency.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="bg-white rounded-lg p-5 mb-3 cursor-grab active:cursor-grabbing hover:shadow-lg transition-all duration-200 border-2 border-[#b1d4e0] hover:border-[#2e8bc0]"
    >
      <div className="mb-3">
        <h3 className="text-base font-bold text-[#0c2d48] mb-2 leading-tight">{competency.competency}</h3>
        <div className="text-xs text-[#145da0] uppercase tracking-wider font-medium border-t border-[#b1d4e0] pt-2">
          {competency.cluster}
        </div>
      </div>
      <p className="text-sm text-gray-800 leading-relaxed">{competency.definition}</p>
    </div>
  );
}

// Card Component for DragOverlay
function Card({ competency }) {
  return (
    <div className="bg-white rounded-lg p-5 shadow-2xl border-2 border-[#2e8bc0] w-full max-w-md">
      <div className="mb-3">
        <h3 className="text-base font-bold text-[#0c2d48] mb-2 leading-tight">{competency.competency}</h3>
        <div className="text-xs text-[#145da0] uppercase tracking-wider font-medium border-t border-[#b1d4e0] pt-2">
          {competency.cluster}
        </div>
      </div>
      <p className="text-sm text-gray-800 leading-relaxed">{competency.definition}</p>
    </div>
  );
}

// Droppable Column Component
function Column({ title, competencies, columnId, showLimit = false, showCount = false, definition = null }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column-${columnId}`,
  });

  // Show only first 3 cards if showLimit is true
  const displayCompetencies = showLimit ? competencies.slice(0, 3) : competencies;

  return (
    <div className="flex-1">
      <div className="bg-[#0c2d48] px-4 py-4 border-b-2 border-[#145da0] rounded-t-lg">
        <h2 className="text-lg font-bold text-white tracking-wide">
          {title}
          {showCount && <span className="ml-2 text-sm font-normal opacity-80">({competencies.length}/6)</span>}
        </h2>
        {definition && (
          <p className="text-xs text-white/70 mt-2 leading-relaxed">{definition}</p>
        )}
      </div>
      <div
        ref={setNodeRef}
        className={`bg-white p-4 min-h-[600px] border-2 border-[#b1d4e0] border-t-0 rounded-b-lg transition-all duration-200 ${
          isOver ? 'bg-[#b1d4e0]/10 border-[#2e8bc0]' : ''
        }`}
      >
        <SortableContext items={displayCompetencies.map(c => c.id)} strategy={verticalListSortingStrategy}>
          {displayCompetencies.map((competency) => (
            <SortableCard key={competency.id} competency={competency} />
          ))}
        </SortableContext>
        {competencies.length === 0 && (
          <div className="flex items-center justify-center h-32 text-[#145da0] text-sm italic">
            Drop cards here
          </div>
        )}
      </div>
    </div>
  );
}

function App() {
  const [competencies, setCompetencies] = useState([]);
  const [activeId, setActiveId] = useState(null);

  useEffect(() => {
    const parsed = parseCSV(competenciesData);
    // Randomize the order using Fisher-Yates shuffle
    const shuffled = [...parsed];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    setCompetencies(shuffled);
  }, []);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragStart = (event) => {
    setActiveId(event.active.id);
  };

  const handleDragOver = (event) => {
    const { active, over } = event;
    if (!over) return;

    const activeCompetency = competencies.find(c => c.id === active.id);
    const overCompetency = competencies.find(c => c.id === over.id);

    if (!activeCompetency) return;

    // Determine which column the card is being dragged over
    let newColumn = activeCompetency.column;

    if (overCompetency) {
      newColumn = overCompetency.column;
    } else {
      // Check if dropped on a column container
      const columnMatch = over.id.toString().match(/column-(strength|proficient|improvement|unsorted)/);
      if (columnMatch) {
        newColumn = columnMatch[1];
      }
    }

    // Prevent adding more than 6 cards to non-unsorted columns
    if (newColumn !== 'unsorted' && activeCompetency.column !== newColumn) {
      const targetColumnCount = competencies.filter(c => c.column === newColumn).length;
      if (targetColumnCount >= 6) {
        return; // Don't allow the move
      }
    }

    if (activeCompetency.column !== newColumn) {
      setCompetencies(prev =>
        prev.map(c =>
          c.id === active.id ? { ...c, column: newColumn } : c
        )
      );
    }
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    setActiveId(null);

    if (!over) return;

    const activeCompetency = competencies.find(c => c.id === active.id);
    const overCompetency = competencies.find(c => c.id === over.id);

    if (!activeCompetency) return;

    // Determine target column
    let targetColumn = activeCompetency.column;
    if (overCompetency) {
      targetColumn = overCompetency.column;
    } else {
      const columnMatch = over.id.toString().match(/column-(strength|proficient|improvement|unsorted)/);
      if (columnMatch) {
        targetColumn = columnMatch[1];
      }
    }

    // Prevent adding more than 6 cards to non-unsorted columns
    if (targetColumn !== 'unsorted' && activeCompetency.column !== targetColumn) {
      const targetColumnCount = competencies.filter(c => c.column === targetColumn).length;
      if (targetColumnCount >= 6) {
        return; // Don't allow the drop
      }
    }

    // Update the competency's column
    if (activeCompetency.column !== targetColumn) {
      setCompetencies(prev =>
        prev.map(c =>
          c.id === active.id ? { ...c, column: targetColumn } : c
        )
      );
    }

    // Reorder within the same column
    if (active.id !== over.id && activeCompetency.column === targetColumn && overCompetency) {
      const sameColumnItems = competencies.filter(c => c.column === targetColumn);
      const oldIndex = sameColumnItems.findIndex(c => c.id === active.id);
      const newIndex = sameColumnItems.findIndex(c => c.id === over.id);

      const reordered = arrayMove(sameColumnItems, oldIndex, newIndex);

      setCompetencies(prev => {
        const other = prev.filter(c => c.column !== targetColumn);
        return [...other, ...reordered];
      });
    }
  };

  const saveAsImage = async () => {
    const element = document.getElementById('columns-only');
    if (!element) return;

    try {
      const canvas = await html2canvas(element, {
        backgroundColor: '#f9fafb',
        scale: 2,
        logging: false,
      });

      const link = document.createElement('a');
      link.download = `competency-sort-${Date.now()}.png`;
      link.href = canvas.toDataURL();
      link.click();
    } catch (error) {
      console.error('Error saving image:', error);
      alert('Failed to save image. Please try again.');
    }
  };

  const strengthCompetencies = competencies.filter(c => c.column === 'strength');
  const proficientCompetencies = competencies.filter(c => c.column === 'proficient');
  const improvementCompetencies = competencies.filter(c => c.column === 'improvement');
  const unsortedCompetencies = competencies.filter(c => c.column === 'unsorted');

  const activeCompetency = activeId ? competencies.find(c => c.id === activeId) : null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#b1d4e0]/20 to-white py-8 px-4">
      <div className="max-w-full mx-auto px-2">
        {/* Header */}
        <div className="text-center mb-8">
          <h1 className="text-5xl font-bold text-[#0c2d48] mb-3 tracking-tight">
            Competency Card Sort
          </h1>
          <p className="text-[#145da0] text-base mb-6 max-w-3xl mx-auto leading-relaxed">
            This self-assessment tool helps you reflect on your professional capabilities. Drag and drop each competency into one of three categories based on your current skill level. Select 6 competencies for each category to create a balanced view of your strengths and development opportunities.
          </p>
          <button
            onClick={saveAsImage}
            className="bg-[#145da0] hover:bg-[#0c2d48] text-white font-semibold px-8 py-3 rounded-lg shadow-md hover:shadow-lg transition-all duration-200 border border-[#145da0]"
          >
            Save as Image
          </button>
        </div>

        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragOver={handleDragOver}
          onDragEnd={handleDragEnd}
        >
          <div id="card-sort-board" className="flex flex-col lg:flex-row gap-5">
            {/* Card Bank on Left - Show only 3 cards at a time */}
            <div className="w-full lg:w-96 flex-shrink-0">
              <SortableContext items={unsortedCompetencies.slice(0, 3).map(c => c.id)} strategy={verticalListSortingStrategy}>
                <Column
                  title="Card Bank"
                  competencies={unsortedCompetencies}
                  columnId="unsorted"
                  showLimit={true}
                  definition="Uncategorized skills to sort"
                />
              </SortableContext>
            </div>

            {/* Three Columns on Right */}
            <div id="columns-only" className="flex-1 flex flex-col lg:flex-row gap-5">
              <div className="flex-1">
                <SortableContext items={strengthCompetencies.map(c => c.id)} strategy={verticalListSortingStrategy}>
                  <Column
                    title="Strength"
                    competencies={strengthCompetencies}
                    columnId="strength"
                    showCount={true}
                    definition="Skills you excel at and consistently demonstrate"
                  />
                </SortableContext>
              </div>

              <div className="flex-1">
                <SortableContext items={proficientCompetencies.map(c => c.id)} strategy={verticalListSortingStrategy}>
                  <Column
                    title="Proficient"
                    competencies={proficientCompetencies}
                    columnId="proficient"
                    showCount={true}
                    definition="Skills you perform competently and reliably"
                  />
                </SortableContext>
              </div>

              <div className="flex-1">
                <SortableContext items={improvementCompetencies.map(c => c.id)} strategy={verticalListSortingStrategy}>
                  <Column
                    title="Area of Improvement"
                    competencies={improvementCompetencies}
                    columnId="improvement"
                    showCount={true}
                    definition="Skills you want to develop and strengthen"
                  />
                </SortableContext>
              </div>
            </div>
          </div>

          <DragOverlay>
            {activeCompetency ? <Card competency={activeCompetency} /> : null}
          </DragOverlay>
        </DndContext>
      </div>
    </div>
  );
}

export default App;
