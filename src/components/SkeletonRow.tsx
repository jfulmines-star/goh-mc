interface Props {
  cols?: number;
  rows?: number;
}

export function SkeletonRow({ cols = 6, rows = 5 }: Props) {
  return (
    <>
      {Array.from({ length: rows }).map((_, ri) => (
        <tr key={ri}>
          {Array.from({ length: cols }).map((_, ci) => (
            <td key={ci} style={{ padding: '12px 16px' }}>
              <div
                style={{
                  height: 14,
                  borderRadius: 4,
                  background: 'linear-gradient(90deg, #f3f4f6 25%, #e5e7eb 50%, #f3f4f6 75%)',
                  backgroundSize: '200% 100%',
                  animation: 'shimmer 1.5s infinite',
                  width: ci === 0 ? '60%' : ci === cols - 1 ? '40%' : '80%',
                }}
              />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export function SkeletonCard({ height = 80 }: { height?: number }) {
  return (
    <div
      style={{
        height,
        borderRadius: 8,
        background: 'linear-gradient(90deg, #f3f4f6 25%, #e5e7eb 50%, #f3f4f6 75%)',
        backgroundSize: '200% 100%',
        animation: 'shimmer 1.5s infinite',
      }}
    />
  );
}
