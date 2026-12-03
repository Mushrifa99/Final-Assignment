
interface Props {
  params: Promise<{
    slug: string;
  }>;
}

export default async function ProductPage({ params }: Props) {
  const { slug } = await params;

  return (
    <main style={{ padding: "50px", color: "white" }}>
      <h1>GreenMarket Product Page</h1>
      <p>Slug: {slug}</p>
      <p>The product route is working!</p>
    </main>
  );
}
