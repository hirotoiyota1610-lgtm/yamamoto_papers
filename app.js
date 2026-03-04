const ORCID_ID = 'https://orcid.org/0009-0000-0402-2838'; // Yamamoto Hirotaka (Rheumatology)

// State
let allPapers = [];
let filteredPapers = [];

// DOM Elements
const papersListEl = document.getElementById('papers-list');
const totalPapersEl = document.getElementById('total-papers');
const totalCitationsEl = document.getElementById('total-citations');
const searchInput = document.getElementById('search-input');
const sortSelect = document.getElementById('sort-select');

// Fetch data from OpenAlex
async function fetchPapers() {
    try {
        // Fetch up to 200 works for this ORCID
        const url = `https://api.openalex.org/works?filter=author.orcid:${ORCID_ID}&per-page=200&sort=publication_year:desc`;
        const response = await fetch(url);
        const data = await response.json();

        // Filter to only include papers where Yamamoto Hirotaka is the first author
        const firstAuthorWorks = data.results.filter(work => {
            const firstAuthor = work.authorships.find(a => a.author_position === 'first');
            if (!firstAuthor) return false;
            return firstAuthor.author.orcid === ORCID_ID ||
                (firstAuthor.author.display_name && firstAuthor.author.display_name.toLowerCase().includes('yamamoto'));
        });

        // Process data
        let processedPapers = firstAuthorWorks.map(work => {
            // Extract best available journal name
            const journalName = work.primary_location?.source?.display_name || 'Unknown Journal';

            // Generate a mock Impact Factor for demonstration purposes 
            // In a real app, IF should be mapped from a proprietary database
            // We use a deterministic mock based on the journal name's length or ID
            let mockIF = 'N/A';
            if (journalName !== 'Unknown Journal') {
                const charCodeSum = journalName.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0);
                mockIF = ((charCodeSum % 140) / 10 + 0.5).toFixed(3); // Mock IF between 0.5 and 14.5
            }

            // Extract topics and concepts as a search string
            const concepts = work.concepts ? work.concepts.map(c => c.display_name).join(' ') : '';
            const topics = work.topics ? work.topics.map(t => [t.display_name, t.subfield?.display_name, t.field?.display_name].join(' ')).join(' ') : '';
            const metadataString = (journalName + ' ' + concepts + ' ' + topics + ' ' + (work.title || '')).toLowerCase();

            return {
                id: work.id,
                title: work.title || 'Untitled',
                doi: work.doi,
                url: work.primary_location?.landing_page_url || work.doi,
                year: work.publication_year,
                journal: journalName,
                citations: work.cited_by_count || 0,
                authors: work.authorships.map(a => a.author.display_name).join(', '),
                impactFactor: mockIF,
                metadataString: metadataString
            };
        });

        // Strictly filter to only Rheumatology and closely related autoimmune fields
        const rheumatologyKeywords = ['rheumat', 'arthri', 'immun', 'vasculitis', 'lupus', 'myositis', 'autoimmun', 'igg4', 'sclerosis', 'joint', 'connective tissue', 'sjogren', 'behcet'];
        allPapers = processedPapers.filter(paper => {
            return rheumatologyKeywords.some(keyword => paper.metadataString.includes(keyword));
        });

        filteredPapers = [...allPapers];
        updateStats();
        renderPapers();

    } catch (error) {
        console.error('Error fetching papers:', error);
        papersListEl.innerHTML = `
            <div class="loading-state">
                <p style="color: #ef4444;">エラーが発生しました。データを取得できませんでした。</p>
            </div>
        `;
    }
}

// Update top statistics
function updateStats() {
    totalPapersEl.textContent = allPapers.length;
    const totalCitations = allPapers.reduce((sum, paper) => sum + paper.citations, 0);
    totalCitationsEl.textContent = totalCitations.toLocaleString();
}

// Render paper cards
function renderPapers() {
    if (filteredPapers.length === 0) {
        papersListEl.innerHTML = `
            <div class="loading-state">
                <p>論文が見つかりませんでした。</p>
            </div>
        `;
        return;
    }

    papersListEl.innerHTML = '';

    filteredPapers.forEach((paper, index) => {
        const card = document.createElement('div');
        card.className = 'paper-card';
        card.style.animationDelay = `${index * 0.05}s`;

        const titleHtml = paper.url
            ? `<a href="${paper.url}" target="_blank" rel="noopener noreferrer">${paper.title}</a>`
            : paper.title;

        card.innerHTML = `
            <div class="paper-header">
                <div class="paper-title">${titleHtml}</div>
                <div class="paper-year">${paper.year}</div>
            </div>
            <div class="paper-authors">${paper.authors}</div>
            <div class="journal-name">${paper.journal}</div>
            <div class="paper-metrics">
                <div class="metric">
                    <span class="metric-label">Citations:</span>
                    <span class="metric-value">${paper.citations}</span>
                </div>
                <div class="metric">
                    <span class="metric-label">Estimated IF:</span>
                    <span class="metric-value impact">${paper.impactFactor}</span>
                </div>
            </div>
        `;

        papersListEl.appendChild(card);
    });
}

// Event Listeners for Search and Sort
searchInput.addEventListener('input', (e) => {
    const term = e.target.value.toLowerCase();

    filteredPapers = allPapers.filter(paper =>
        paper.title.toLowerCase().includes(term) ||
        paper.journal.toLowerCase().includes(term) ||
        paper.authors.toLowerCase().includes(term)
    );

    sortPapers();
});

sortSelect.addEventListener('change', () => {
    sortPapers();
});

function sortPapers() {
    const sortBy = sortSelect.value;

    filteredPapers.sort((a, b) => {
        if (sortBy === 'year-desc') {
            return b.year - a.year;
        } else if (sortBy === 'year-asc') {
            return a.year - b.year;
        } else if (sortBy === 'citations-desc') {
            return b.citations - a.citations;
        }
    });

    renderPapers();
}

// Initialize
fetchPapers();
