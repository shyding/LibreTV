// 豆瓣热门电影电视剧推荐功能

// 豆瓣标签列表 - 修改为默认标签
let defaultMovieTags = ['热门', '最新', '经典', '豆瓣高分', '冷门佳片', '华语', '欧美', '韩国', '日本', '动作', '喜剧', '日综', '爱情', '科幻', '悬疑', '恐怖', '治愈'];
let defaultTvTags = ['热门', '美剧', '英剧', '韩剧', '日剧', '国产剧', '港剧', '日本动画', '综艺', '纪录片'];

// 用户标签列表 - 存储用户实际使用的标签（包含保留的系统标签和用户添加的自定义标签）
let movieTags = [];
let tvTags = [];

// 加载用户标签
function loadUserTags() {
    try {
        // 尝试从本地存储加载用户保存的标签
        const savedMovieTags = localStorage.getItem('userMovieTags');
        const savedTvTags = localStorage.getItem('userTvTags');
        
        // 如果本地存储中有标签数据，则使用它
        if (savedMovieTags) {
            movieTags = JSON.parse(savedMovieTags);
        } else {
            // 否则使用默认标签
            movieTags = [...defaultMovieTags];
        }
        
        if (savedTvTags) {
            tvTags = JSON.parse(savedTvTags);
        } else {
            // 否则使用默认标签
            tvTags = [...defaultTvTags];
        }
    } catch (e) {
        console.error('加载标签失败：', e);
        // 初始化为默认值，防止错误
        movieTags = [...defaultMovieTags];
        tvTags = [...defaultTvTags];
    }
}

// 保存用户标签
function saveUserTags() {
    try {
        localStorage.setItem('userMovieTags', JSON.stringify(movieTags));
        localStorage.setItem('userTvTags', JSON.stringify(tvTags));
    } catch (e) {
        console.error('保存标签失败：', e);
        showToast('保存标签失败', 'error');
    }
}

let doubanMovieTvCurrentSwitch = 'movie';
let adultCurrentCat = '全部';
let adultPage = 1;
let adultDetailCats = null;
let doubanRenderGen = 0; // 模式/分类切换代次, 丢弃过期异步结果, 防成人分类污染正常标签与列表
let doubanCurrentTag = '热门';
let doubanPageStart = 0;
const doubanPageSize = 16; // 一次显示的项目数量

// 初始化豆瓣功能
function initDouban() {
    // 设置豆瓣开关的初始状态
    const doubanToggle = document.getElementById('doubanToggle');
    if (doubanToggle) {
        const isEnabled = localStorage.getItem('doubanEnabled') === 'true';
        doubanToggle.checked = isEnabled;
        
        // 设置开关外观
        const toggleBg = doubanToggle.nextElementSibling;
        const toggleDot = toggleBg.nextElementSibling;
        if (isEnabled) {
            toggleBg.classList.add('bg-pink-600');
            toggleDot.classList.add('translate-x-6');
        }
        
        // 添加事件监听
        doubanToggle.addEventListener('change', function(e) {
            const isChecked = e.target.checked;
            localStorage.setItem('doubanEnabled', isChecked);
            
            // 更新开关外观
            if (isChecked) {
                toggleBg.classList.add('bg-pink-600');
                toggleDot.classList.add('translate-x-6');
            } else {
                toggleBg.classList.remove('bg-pink-600');
                toggleDot.classList.remove('translate-x-6');
            }
            
            // 更新显示状态
            updateDoubanVisibility();
        });
        
        // 初始更新显示状态
        updateDoubanVisibility();

        // 滚动到页面顶部
        window.scrollTo(0, 0);
    }

    // 黄色过滤开关变化时刷新标签行(成人入口显隐); 开启过滤时退出成人模式
    document.getElementById('yellowFilterToggle')?.addEventListener('change', function() {
        if (localStorage.getItem('yellowFilterEnabled') === 'true' && doubanMovieTvCurrentSwitch === 'adult') {
            doubanRenderGen++;
            doubanRenderGen++;
            doubanMovieTvCurrentSwitch = 'movie';
            doubanCurrentTag = '热门'; doubanPageStart = 0;
            document.getElementById('douban-movie-toggle')?.classList.add('bg-pink-600','text-white');
            renderRecommend(doubanCurrentTag, doubanPageSize, doubanPageStart);
        }
        renderDoubanTags();
    });

    // 加载用户标签
    loadUserTags();

    // 渲染电影/电视剧切换
    renderDoubanMovieTvSwitch();
    
    // 渲染豆瓣标签
    renderDoubanTags();
    
    // 换一批按钮事件监听
    setupDoubanRefreshBtn();
    
    // 初始加载热门内容
    if (localStorage.getItem('doubanEnabled') === 'true') {
        renderRecommend(doubanCurrentTag, doubanPageSize, doubanPageStart);
    }
}

// 根据设置更新豆瓣区域的显示状态
function updateDoubanVisibility() {
    const doubanArea = document.getElementById('doubanArea');
    if (!doubanArea) return;
    
    const isEnabled = localStorage.getItem('doubanEnabled') === 'true';
    const isSearching = document.getElementById('resultsArea') && 
        !document.getElementById('resultsArea').classList.contains('hidden');
    
    // 只有在启用且没有搜索结果显示时才显示豆瓣区域
    if (isEnabled && !isSearching) {
        doubanArea.classList.remove('hidden');
        // 如果豆瓣结果为空，重新加载
        if (document.getElementById('douban-results').children.length === 0) {
            renderRecommend(doubanCurrentTag, doubanPageSize, doubanPageStart);
        }
    } else {
        doubanArea.classList.add('hidden');
    }
}

// 只填充搜索框，不执行搜索，让用户自主决定搜索时机
function fillSearchInput(title) {
    if (!title) return;
    
    // 安全处理标题，防止XSS
    const safeTitle = title
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
    
    const input = document.getElementById('searchInput');
    if (input) {
        input.value = title;
        
        // 聚焦搜索框，便于用户立即使用键盘操作
        input.focus();
        
        // 显示一个提示，告知用户点击搜索按钮进行搜索
        showToast('已填充搜索内容，点击搜索按钮开始搜索', 'info');
    }
}

// 填充搜索框并执行搜索
function fillAndSearch(title) {
    if (!title) return;
    
    // 安全处理标题，防止XSS
    const safeTitle = title
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
    
    const input = document.getElementById('searchInput');
    if (input) {
        input.value = title;
        search(); // 使用已有的search函数执行搜索
        
        // 同时更新浏览器URL，使其反映当前的搜索状态
        try {
            // 使用URI编码确保特殊字符能够正确显示
            const encodedQuery = encodeURIComponent(title);
            // 使用HTML5 History API更新URL，不刷新页面
            window.history.pushState(
                { search: title }, 
                `搜索: ${title} - LibreTV`, 
                `/s=${encodedQuery}`
            );
            // 更新页面标题
            document.title = `搜索: ${title} - LibreTV`;
        } catch (e) {
            console.error('更新浏览器历史失败:', e);
        }
    }
}

// 填充搜索框，确保豆瓣资源API被选中，然后执行搜索
async function fillAndSearchWithDouban(title) {
    if (!title) return;
    
    // 安全处理标题，防止XSS
    const safeTitle = title
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
    
    // 填充搜索框并执行搜索
    const input = document.getElementById('searchInput');
    if (input) {
        input.value = title;
        await search(); // 使用已有的search函数执行搜索
        
        // 更新浏览器URL，使其反映当前的搜索状态
        try {
            // 使用URI编码确保特殊字符能够正确显示
            const encodedQuery = encodeURIComponent(title);
            // 使用HTML5 History API更新URL，不刷新页面
            window.history.pushState(
                { search: title }, 
                `搜索: ${title} - LibreTV`, 
                `/s=${encodedQuery}`
            );
            // 更新页面标题
            document.title = `搜索: ${title} - LibreTV`;
        } catch (e) {
            console.error('更新浏览器历史失败:', e);
        }

        if (window.innerWidth <= 768) {
          window.scrollTo({
              top: 0,
              behavior: 'smooth'
          });
        }
    }
}

// 渲染电影/电视剧切换器
function renderDoubanMovieTvSwitch() {
    // 获取切换按钮元素
    const movieToggle = document.getElementById('douban-movie-toggle');
    const tvToggle = document.getElementById('douban-tv-toggle');
    if (!movieToggle ||!tvToggle) return;

    movieToggle.addEventListener('click', function() {
        if (doubanMovieTvCurrentSwitch !== 'movie') {
            // 更新按钮样式
            movieToggle.classList.add('bg-pink-600', 'text-white');
            movieToggle.classList.remove('text-gray-300');
            
            tvToggle.classList.remove('bg-pink-600', 'text-white');
            tvToggle.classList.add('text-gray-300');
            
            doubanRenderGen++;
            doubanMovieTvCurrentSwitch = 'movie';
            doubanCurrentTag = '热门';

            // 重新加载豆瓣内容
            renderDoubanTags(movieTags);

            // 换一批按钮事件监听
            setupDoubanRefreshBtn();
            
            // 初始加载热门内容
            if (localStorage.getItem('doubanEnabled') === 'true') {
                renderRecommend(doubanCurrentTag, doubanPageSize, doubanPageStart);
            }
        }
    });
    
    // 电视剧按钮点击事件
    tvToggle.addEventListener('click', function() {
        if (doubanMovieTvCurrentSwitch !== 'tv') {
            // 更新按钮样式
            tvToggle.classList.add('bg-pink-600', 'text-white');
            tvToggle.classList.remove('text-gray-300');
            
            movieToggle.classList.remove('bg-pink-600', 'text-white');
            movieToggle.classList.add('text-gray-300');
            
            doubanRenderGen++;
            doubanMovieTvCurrentSwitch = 'tv';
            doubanCurrentTag = '热门';

            // 重新加载豆瓣内容
            renderDoubanTags(tvTags);

            // 换一批按钮事件监听
            setupDoubanRefreshBtn();
            
            // 初始加载热门内容
            if (localStorage.getItem('doubanEnabled') === 'true') {
                renderRecommend(doubanCurrentTag, doubanPageSize, doubanPageStart);
            }
        }
    });
}

// 渲染豆瓣标签选择器
function renderDoubanTags(tags) {
    const tagContainer = document.getElementById('douban-tags');
    if (!tagContainer) return;
    
    if (doubanMovieTvCurrentSwitch === 'adult') { renderAdultTags(tagContainer); return; }
    if (doubanMovieTvCurrentSwitch === 'platform') { renderPlatformTags(tagContainer); return; }
    // 确定当前应该使用的标签列表
    const currentTags = doubanMovieTvCurrentSwitch === 'movie' ? movieTags : tvTags;
    
    // 清空标签容器
    tagContainer.innerHTML = '';

    // 先添加标签管理按钮
    const manageBtn = document.createElement('button');
    manageBtn.className = 'py-1.5 px-3.5 rounded text-sm font-medium transition-all duration-300 bg-[#1a1a1a] text-gray-300 hover:bg-pink-700 hover:text-white border border-[#333] hover:border-white';
    manageBtn.innerHTML = '<span class="flex items-center"><svg class="w-3 h-3 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6"></path></svg>管理标签</span>';
    manageBtn.onclick = function() {
        showTagManageModal();
    };
    tagContainer.appendChild(manageBtn);

    // 添加所有标签
    currentTags.forEach(tag => {
        const btn = document.createElement('button');
        
        // 设置样式
        let btnClass = 'py-1.5 px-3.5 rounded text-sm font-medium transition-all duration-300 border ';
        
        // 当前选中的标签使用高亮样式
        if (tag === doubanCurrentTag) {
            btnClass += 'bg-pink-600 text-white shadow-md border-white';
        } else {
            btnClass += 'bg-[#1a1a1a] text-gray-300 hover:bg-pink-700 hover:text-white border-[#333] hover:border-white';
        }
        
        btn.className = btnClass;
        btn.textContent = tag;
        
        btn.onclick = function() {
            if (doubanCurrentTag !== tag) {
                doubanCurrentTag = tag;
                doubanPageStart = 0;
                renderRecommend(doubanCurrentTag, doubanPageSize, doubanPageStart);
                renderDoubanTags();
            }
        };
        
        tagContainer.appendChild(btn);
    });

    // 平台直达入口: 成人之前, 保证成人仍在最后
    const platformBtn = document.createElement('button');
    platformBtn.className = 'py-1.5 px-3.5 rounded text-sm font-medium transition-all duration-300 bg-[#1a1a1a] text-amber-400 hover:bg-pink-700 hover:text-white border border-amber-900 hover:border-white';
    platformBtn.textContent = '平台直达';
    platformBtn.onclick = function() {
        doubanRenderGen++;
        doubanMovieTvCurrentSwitch = 'platform';
        document.getElementById('douban-movie-toggle')?.classList.remove('bg-pink-600','text-white');
        document.getElementById('douban-tv-toggle')?.classList.remove('bg-pink-600','text-white');
        renderDoubanTags();
        renderPlatformPanel();
    };
    tagContainer.appendChild(platformBtn);

    // 成人入口: 标签行内, 黄色过滤关闭时显示
    if (localStorage.getItem('yellowFilterEnabled') !== 'true') {
        const adultBtn = document.createElement('button');
        adultBtn.className = 'py-1.5 px-3.5 rounded text-sm font-medium transition-all duration-300 bg-[#1a1a1a] text-pink-400 hover:bg-pink-700 hover:text-white border border-pink-900 hover:border-white';
        adultBtn.textContent = '成人';
        adultBtn.onclick = function() {
            doubanRenderGen++;
            doubanMovieTvCurrentSwitch = 'adult';
            adultCurrentCat = '全部';
            adultPage = 1;
            document.getElementById('douban-movie-toggle')?.classList.remove('bg-pink-600','text-white');
            document.getElementById('douban-tv-toggle')?.classList.remove('bg-pink-600','text-white');
            renderDoubanTags();
            renderAdultList(1);
        };
        tagContainer.appendChild(adultBtn);
    }
}

// 设置换一批按钮事件
function setupDoubanRefreshBtn() {
    // 修复ID，使用正确的ID douban-refresh 而不是 douban-refresh-btn
    const btn = document.getElementById('douban-refresh');
    if (!btn) return;
    
    btn.onclick = function() {
        if (doubanMovieTvCurrentSwitch === 'adult') { adultPage++; renderAdultList(adultPage); return; }
        if (doubanMovieTvCurrentSwitch === 'platform') { renderPlatformPanel(); return; }
        doubanPageStart += doubanPageSize;
        if (doubanPageStart > 9 * doubanPageSize) {
            doubanPageStart = 0;
        }
        
        renderRecommend(doubanCurrentTag, doubanPageSize, doubanPageStart);
    };
}

function fetchDoubanTags() {
    const movieTagsTarget = `https://movie.douban.com/j/search_tags?type=movie`
    fetchDoubanData(movieTagsTarget)
        .then(data => {
            movieTags = data.tags;
            if (doubanMovieTvCurrentSwitch === 'movie') {
                renderDoubanTags(movieTags);
            }
        })
        .catch(error => {
            console.error("获取豆瓣热门电影标签失败：", error);
        });
    const tvTagsTarget = `https://movie.douban.com/j/search_tags?type=tv`
    fetchDoubanData(tvTagsTarget)
       .then(data => {
            tvTags = data.tags;
            if (doubanMovieTvCurrentSwitch === 'tv') {
                renderDoubanTags(tvTags);
            }
        })
       .catch(error => {
            console.error("获取豆瓣热门电视剧标签失败：", error);
        });
}

// 渲染热门推荐内容
function renderRecommend(tag, pageLimit, pageStart) {
    const container = document.getElementById("douban-results");
    if (!container) return;

    const loadingOverlayHTML = `
        <div class="absolute inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-10">
            <div class="flex items-center justify-center">
                <div class="w-6 h-6 border-2 border-pink-500 border-t-transparent rounded-full animate-spin inline-block"></div>
                <span class="text-pink-500 ml-4">加载中...</span>
            </div>
        </div>
    `;

    container.classList.add("relative");
    container.insertAdjacentHTML('beforeend', loadingOverlayHTML);
    
    const genreTags = ['动作','喜剧','爱情','科幻','悬疑','恐怖'];
    const target = genreTags.includes(tag)
        ? `https://movie.douban.com/j/new_search_subjects?sort=T&range=0,10&tags=电影,${tag}&start=${pageStart}`
        : `https://movie.douban.com/j/search_subjects?type=${doubanMovieTvCurrentSwitch}&tag=${tag}&sort=recommend&page_limit=${pageLimit}&page_start=${pageStart}`;
    
    const _gen = doubanRenderGen, _sw = doubanMovieTvCurrentSwitch;
    // 使用通用请求函数
    fetchDoubanData(target)
        .then(data => {
            if (_gen !== doubanRenderGen || _sw !== doubanMovieTvCurrentSwitch || _sw === 'adult') return;
            renderDoubanCards(data, container);
        })
        .catch(error => {
            if (_gen !== doubanRenderGen || _sw !== doubanMovieTvCurrentSwitch || _sw === 'adult') return;
            console.error("获取豆瓣数据失败：", error);
            container.innerHTML = `
                <div class="col-span-full text-center py-8">
                    <div class="text-red-400">❌ 获取豆瓣数据失败，请稍后重试</div>
                    <div class="text-gray-500 text-sm mt-2">提示：使用VPN可能有助于解决此问题</div>
                </div>
            `;
        });
}

async function fetchDoubanDataOnce(url, timeoutMs) {
    // 添加超时控制
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs || 10000);
    
    // 设置请求选项，包括信号和头部
    const fetchOptions = {
        signal: controller.signal,
        headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36',
            'Referer': 'https://movie.douban.com/',
            'Accept': 'application/json, text/plain, */*',
        }
    };

    try {
        // 添加鉴权参数到代理URL
        const proxiedUrl = await window.ProxyAuth?.addAuthToProxyUrl ? 
            await window.ProxyAuth.addAuthToProxyUrl(PROXY_URL + encodeURIComponent(url)) :
            PROXY_URL + encodeURIComponent(url);
            
        // 尝试直接访问（豆瓣API可能允许部分CORS请求）
        const response = await fetch(proxiedUrl, fetchOptions);
        clearTimeout(timeoutId);
        
        if (!response.ok) {
            throw new Error(`HTTP error! Status: ${response.status}`);
        }
        
        return await response.json();
    } catch (err) {
        console.error("豆瓣 API 请求失败：", err);
        throw err;
    } finally {
        clearTimeout(timeoutId);
    }
}

// 豆瓣/上游偶发超时, 失败重试一次
async function fetchDoubanData(url, timeoutMs, noRetry) {
    try { return await fetchDoubanDataOnce(url, timeoutMs); }
    catch (e) { if (noRetry) throw e; return await fetchDoubanDataOnce(url, timeoutMs); }
}

// 抽取渲染豆瓣卡片的逻辑到单独函数
function renderDoubanCards(data, container) {
    // 创建文档片段以提高性能
    const fragment = document.createDocumentFragment();
    
    // 如果没有数据
    const subjects = data.subjects || data.data || [];
    if (!subjects.length) {
        const emptyEl = document.createElement("div");
        emptyEl.className = "col-span-full text-center py-8";
        emptyEl.innerHTML = `
            <div class="text-pink-500">❌ 暂无数据，请尝试其他分类或刷新</div>
        `;
        fragment.appendChild(emptyEl);
    } else {
        // 循环创建每个影视卡片
        subjects.forEach(item => {
            const card = document.createElement("div");
            card.className = "bg-[#111] hover:bg-[#222] transition-all duration-300 rounded-lg overflow-hidden flex flex-col transform hover:scale-105 shadow-md hover:shadow-lg";
            
            // 生成卡片内容，确保安全显示（防止XSS）
            const safeTitle = item.title
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
            
            const safeRate = (item.rate || "暂无")
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;');
            
            // 处理图片URL
            // 1. 直接使用豆瓣图片URL (添加no-referrer属性)
            const originalCoverUrl = item.cover;
            
            // 2. 也准备代理URL作为备选
            let _h = localStorage.getItem('proxyAuthHash') || '';
            if (!_h) { try { _h = JSON.parse(localStorage.getItem('passwordVerified') || '{}').passwordHash || ''; } catch (e) {} }
            if (!_h && window.__ENV__ && window.__ENV__.PASSWORD) _h = window.__ENV__.PASSWORD;
            const proxiedCoverUrl = PROXY_URL + encodeURIComponent(originalCoverUrl) + (_h ? `?auth=${encodeURIComponent(_h)}&t=${Date.now()}` : '');
            
            // 为不同设备优化卡片布局
            const jsTitle = item.title.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/"/g, '&quot;');
            const clickAction = (item.vod_id && item.source_code)
                ? `showDetails('${item.vod_id}', '${jsTitle}', '${item.source_code}')`
                : `fillAndSearchWithDouban('${jsTitle}')`;
            card.innerHTML = `
                <div class="relative w-full aspect-[2/3] overflow-hidden cursor-pointer" onclick="${clickAction}">
                    <img src="${proxiedCoverUrl}" alt="${safeTitle}" 
                        class="w-full h-full object-cover transition-transform duration-500 hover:scale-110"
                        onerror="this.onerror=null; this.src='image/nomedia.png'; this.classList.add('object-contain');"
                        loading="lazy" referrerpolicy="no-referrer">
                    <div class="absolute inset-0 bg-gradient-to-t from-black to-transparent opacity-60"></div>
                    <div class="absolute bottom-2 left-2 bg-black/70 text-white text-xs px-2 py-1 rounded-sm">
                        <span class="text-yellow-400">★</span> ${safeRate}
                    </div>
                    <div class="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded-sm hover:bg-[#333] transition-colors">
                        <a href="${item.url}" target="_blank" rel="noopener noreferrer" title="在豆瓣查看" onclick="event.stopPropagation();">
                            🔗
                        </a>
                    </div>
                </div>
                <div class="p-2 text-center bg-[#111]">
                    <button onclick="${clickAction}" 
                            class="text-sm font-medium text-white truncate w-full hover:text-pink-400 transition"
                            title="${safeTitle}">
                        ${safeTitle}
                    </button>
                </div>
            `;
            
            fragment.appendChild(card);
        });
    }
    
    // 清空并添加所有新元素
    container.innerHTML = "";
    container.appendChild(fragment);
}

// 重置到首页
function resetToHome() {
    resetSearchArea();
    updateDoubanVisibility();
}

// 加载豆瓣首页内容
document.addEventListener('DOMContentLoaded', initDouban);

// 显示标签管理模态框
function showTagManageModal() {
    // 确保模态框在页面上只有一个实例
    let modal = document.getElementById('tagManageModal');
    if (modal) {
        document.body.removeChild(modal);
    }
    
    // 创建模态框元素
    modal = document.createElement('div');
    modal.id = 'tagManageModal';
    modal.className = 'fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-40';
    
    // 当前使用的标签类型和默认标签
    const isMovie = doubanMovieTvCurrentSwitch === 'movie';
    const currentTags = isMovie ? movieTags : tvTags;
    const defaultTags = isMovie ? defaultMovieTags : defaultTvTags;
    
    // 模态框内容
    modal.innerHTML = `
        <div class="bg-[#191919] rounded-lg p-6 max-w-md w-full max-h-[90vh] overflow-y-auto relative">
            <button id="closeTagModal" class="absolute top-4 right-4 text-gray-400 hover:text-white text-xl">&times;</button>
            
            <h3 class="text-xl font-bold text-white mb-4">标签管理 (${isMovie ? '电影' : '电视剧'})</h3>
            
            <div class="mb-4">
                <div class="flex justify-between items-center mb-2">
                    <h4 class="text-lg font-medium text-gray-300">标签列表</h4>
                    <button id="resetTagsBtn" class="text-xs px-2 py-1 bg-gray-700 hover:bg-gray-600 text-white rounded">
                        恢复默认标签
                    </button>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-4" id="tagsGrid">
                    ${currentTags.length ? currentTags.map(tag => {
                        // "热门"标签不能删除
                        const canDelete = tag !== '热门';
                        return `
                            <div class="bg-[#1a1a1a] text-gray-300 py-1.5 px-3 rounded text-sm font-medium flex justify-between items-center group">
                                <span>${tag}</span>
                                ${canDelete ? 
                                    `<button class="delete-tag-btn text-gray-500 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity" 
                                        data-tag="${tag}">✕</button>` : 
                                    `<span class="text-gray-500 text-xs italic opacity-0 group-hover:opacity-100">必需</span>`
                                }
                            </div>
                        `;
                    }).join('') : 
                    `<div class="col-span-full text-center py-4 text-gray-500">无标签，请添加或恢复默认</div>`}
                </div>
            </div>
            
            <div class="border-t border-gray-700 pt-4">
                <h4 class="text-lg font-medium text-gray-300 mb-3">添加新标签</h4>
                <form id="addTagForm" class="flex items-center">
                    <input type="text" id="newTagInput" placeholder="输入标签名称..." 
                           class="flex-1 bg-[#222] text-white border border-gray-700 rounded px-3 py-2 focus:outline-none focus:border-pink-500">
                    <button type="submit" class="ml-2 bg-pink-600 hover:bg-pink-700 text-white px-4 py-2 rounded">添加</button>
                </form>
                <p class="text-xs text-gray-500 mt-2">提示：标签名称不能为空，不能重复，不能包含特殊字符</p>
            </div>
        </div>
    `;
    
    // 添加模态框到页面
    document.body.appendChild(modal);
    
    // 焦点放在输入框上
    setTimeout(() => {
        document.getElementById('newTagInput').focus();
    }, 100);
    
    // 添加事件监听器 - 关闭按钮
    document.getElementById('closeTagModal').addEventListener('click', function() {
        document.body.removeChild(modal);
    });
    
    // 添加事件监听器 - 点击模态框外部关闭
    modal.addEventListener('click', function(e) {
        if (e.target === modal) {
            document.body.removeChild(modal);
        }
    });
    
    // 添加事件监听器 - 恢复默认标签按钮
    document.getElementById('resetTagsBtn').addEventListener('click', function() {
        resetTagsToDefault();
        showTagManageModal(); // 重新加载模态框
    });
    
    // 添加事件监听器 - 删除标签按钮
    const deleteButtons = document.querySelectorAll('.delete-tag-btn');
    deleteButtons.forEach(btn => {
        btn.addEventListener('click', function() {
            const tagToDelete = this.getAttribute('data-tag');
            deleteTag(tagToDelete);
            showTagManageModal(); // 重新加载模态框
        });
    });
    
    // 添加事件监听器 - 表单提交
    document.getElementById('addTagForm').addEventListener('submit', function(e) {
        e.preventDefault();
        const input = document.getElementById('newTagInput');
        const newTag = input.value.trim();
        
        if (newTag) {
            addTag(newTag);
            input.value = '';
            showTagManageModal(); // 重新加载模态框
        }
    });
}

// 添加标签
function addTag(tag) {
    // 安全处理标签名，防止XSS
    const safeTag = tag
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
    
    // 确定当前使用的是电影还是电视剧标签
    const isMovie = doubanMovieTvCurrentSwitch === 'movie';
    const currentTags = isMovie ? movieTags : tvTags;
    
    // 检查是否已存在（忽略大小写）
    const exists = currentTags.some(
        existingTag => existingTag.toLowerCase() === safeTag.toLowerCase()
    );
    
    if (exists) {
        showToast('标签已存在', 'warning');
        return;
    }
    
    // 添加到对应的标签数组
    if (isMovie) {
        movieTags.push(safeTag);
    } else {
        tvTags.push(safeTag);
    }
    
    // 保存到本地存储
    saveUserTags();
    
    // 重新渲染标签
    renderDoubanTags();
    
    showToast('标签添加成功', 'success');
}

// 删除标签
function deleteTag(tag) {
    // 热门标签不能删除
    if (tag === '热门') {
        showToast('热门标签不能删除', 'warning');
        return;
    }
    
    // 确定当前使用的是电影还是电视剧标签
    const isMovie = doubanMovieTvCurrentSwitch === 'movie';
    const currentTags = isMovie ? movieTags : tvTags;
    
    // 寻找标签索引
    const index = currentTags.indexOf(tag);
    
    // 如果找到标签，则删除
    if (index !== -1) {
        currentTags.splice(index, 1);
        
        // 保存到本地存储
        saveUserTags();
        
        // 如果当前选中的是被删除的标签，则重置为"热门"
        if (doubanCurrentTag === tag) {
            doubanCurrentTag = '热门';
            doubanPageStart = 0;
            renderRecommend(doubanCurrentTag, doubanPageSize, doubanPageStart);
        }
        
        // 重新渲染标签
        renderDoubanTags();
        
        showToast('标签删除成功', 'success');
    }
}

// 重置为默认标签
function resetTagsToDefault() {
    // 确定当前使用的是电影还是电视剧
    const isMovie = doubanMovieTvCurrentSwitch === 'movie';
    
    // 重置为默认标签
    if (isMovie) {
        movieTags = [...defaultMovieTags];
    } else {
        tvTags = [...defaultTvTags];
    }
    
    // 设置当前标签为热门
    doubanCurrentTag = '热门';
    doubanPageStart = 0;
    
    // 保存到本地存储
    saveUserTags();
    
    // 重新渲染标签和内容
    renderDoubanTags();
    renderRecommend(doubanCurrentTag, doubanPageSize, doubanPageStart);
    
    showToast('已恢复默认标签', 'success');
}

// 成人分类: 全部跨源跨地区合并 (源key, 分类id), 2026-12-31 经 tv 代理逐个实测均 20 条有数据
// 明细分类同样跨源合并 (如制服诱惑含极品/大奶子国产制服丝袜/155, 不再只有日本来源), 无数据分类已剔除
const ADULT_CATS = {
    '国产': [['jipin',55],['jipin',89],['danaizi',21],['danaizi',26],['zy155',2],['zy155',10]],
    '日本': [['jipin',57],['jipin',54],['jipin',62],['zy155',1],['zy155',6]],
    '欧美': [['jipin',58],['danaizi',45],['zy155',8],['zy155',37]],
    '制服诱惑': [['jipin',64],['danaizi',36],['danaizi',24],['zy155',3]],
    '巨乳系列': [['jipin',70],['zy155',15]],
    '人妻熟女': [['jipin',63],['jipin',85],['danaizi',46],['zy155',11]],
    '自拍偷拍': [['jipin',60],['danaizi',23],['zy155',10]],
    '中文字幕': [['jipin',62],['danaizi',38],['zy155',6]],
    '无码专区': [['jipin',54],['danaizi',39],['zy155',1],['zy155',37]],
    'AV明星': [['jipin',66],['zy155',38]],
    'SM重味': [['jipin',68],['danaizi',47],['zy155',39]],
    '动漫精品': [['jipin',59],['danaizi',48],['zy155',7]],
    '伦理影片': [['jipin',61],['zy155',4]],
    '精品探花': [['jipin',81],['danaizi',26]],
    '网红主播': [['jipin',82],['danaizi',21],['zy155',9],['zy155',35]],
    '教师学生': [['jipin',74],['danaizi',27]],
    'AI换脸': [['jipin',76],['danaizi',33],['zy155',5]],
    'AV解说': [['jipin',78],['danaizi',28],['zy155',40]],
    '多人群交': [['danaizi',40],['zy155',14]],
    '女同性恋': [['danaizi',50],['zy155',13]],
    '汉服': [['jipin','wd:汉服'],['danaizi','wd:汉服'],['zy155','wd:汉服']],
    '古装': [['jipin','wd:古装'],['danaizi','wd:古装'],['zy155','wd:古装']]
};
const ADULT_CAT_ORDER = ['全部','国产','日本','欧美','制服诱惑','巨乳系列','人妻熟女','自拍偷拍','中文字幕','无码专区','AV明星','SM重味','动漫精品','伦理影片','精品探花','网红主播','教师学生','AI换脸','AV解说','多人群交','女同性恋','汉服','古装'];

function adultTagBtn(label, active, onclick) {
    const btn = document.createElement('button');
    btn.className = 'py-1.5 px-3.5 rounded text-sm font-medium transition-all duration-300 border ' +
        (active ? 'bg-pink-600 text-white shadow-md border-white'
                : 'bg-[#1a1a1a] text-gray-300 hover:bg-pink-700 hover:text-white border-[#333] hover:border-white');
    btn.textContent = label;
    btn.onclick = onclick;
    return btn;
}

// 同步渲染: 成人二级分类只在成人模式出现, 切回电影/电视剧立即恢复正常标签, 无异步残留
function renderAdultTags(tagContainer) {
    tagContainer.innerHTML = '';
    tagContainer.appendChild(adultTagBtn('← 返回', false, function() {
        doubanRenderGen++;
        doubanMovieTvCurrentSwitch = 'movie';
        doubanCurrentTag = '热门'; doubanPageStart = 0;
        document.getElementById('douban-movie-toggle')?.classList.add('bg-pink-600','text-white');
        document.getElementById('douban-tv-toggle')?.classList.remove('bg-pink-600','text-white');
        renderDoubanTags();
        renderRecommend(doubanCurrentTag, doubanPageSize, doubanPageStart);
    }));
    ADULT_CAT_ORDER.forEach(cat => {
        tagContainer.appendChild(adultTagBtn(cat, adultCurrentCat === cat, function() {
            if (adultCurrentCat === cat) return;
            doubanRenderGen++;
            adultCurrentCat = cat; adultPage = 1;
            renderDoubanTags(); renderAdultList(1);
        }));
    });
}

const adultCache = new Map();
async function fetchAdultItems(apiKey, typeId, page) {
    const api = API_SITES[apiKey];
    if (!api) return [];
    const cacheKey = apiKey + '|' + typeId + '|' + page;
    const hit = adultCache.get(cacheKey);
    if (hit && Date.now() - hit.t < 300000) return hit.v;
    const url = `${api.api}?ac=videolist&pg=${page}` + (typeof typeId === 'string' && typeId.startsWith('wd:') ? `&wd=${encodeURIComponent(typeId.slice(3))}` : (typeId ? `&t=${typeId}` : ''));
    // 单源4秒超时不重试: 慢源直接丢弃, 不拖死整类 (原10秒x两层重试最慢40秒)
    const data = await fetchDoubanData(url, 15000, false);
    const list = (data && data.list) || [];
    if (!list.length) throw new Error('empty');
    const v = list.map(x => ({title: x.vod_name, cover: x.vod_pic, rate: x.vod_remarks || '', url: '#', vod_id: x.vod_id, source_code: apiKey}));
    adultCache.set(cacheKey, {t: Date.now(), v});
    return v;
}

async function renderAdultList(page) {
    const container = document.getElementById('douban-results');
    if (!container) return;
    const gen = doubanRenderGen, cat = adultCurrentCat;
    container.innerHTML = '<div class="col-span-full text-center py-8 text-gray-400">加载中...</div>';
    const sources = ADULT_CATS[cat] || [['jipin',null],['danaizi',null],['zy155',null],['zy155b',null]];
    const groups = [];
    let rendered = false;
    const mergeRender = () => {
        if (gen !== doubanRenderGen || doubanMovieTvCurrentSwitch !== 'adult' || cat !== adultCurrentCat) return;
        const items = [], seen = new Set();
        for (let i = 0; items.length < 24; i++) {
            let added = false;
            for (const g of groups) {
                if (g[i] && !seen.has(g[i].title)) { seen.add(g[i].title); items.push(g[i]); added = true; }
                if (items.length >= 24) break;
            }
            if (!added) break;
        }
        if (items.length) { rendered = true; renderDoubanCards({subjects: items.slice(0, 24)}, container); }
    };
    // 先到先渲染: 任一源返回立即出首屏, 其余源回来再合并刷新
    await Promise.allSettled(sources.map(([k, t]) => fetchAdultItems(k, t, page).then(v => { groups.push(v); mergeRender(); })));
    if (gen !== doubanRenderGen || doubanMovieTvCurrentSwitch !== 'adult' || cat !== adultCurrentCat) return;
    if (!rendered) container.innerHTML = '<div class="col-span-full text-center py-8 text-pink-500">暂无数据，请换分类或刷新</div>';
}

// 平台直达: 站内搜片名 -> 各平台官方搜索页; 粘贴链接仅打开官方页面
const PLATFORMS = [
    {id:'iqiyi', name:'爱奇艺', hosts:['iqiyi.com'], search:q=>'https://so.iqiyi.com/so/q_'+encodeURIComponent(q), home:'https://www.iqiyi.com/'},
    {id:'tencent', name:'腾讯视频', hosts:['v.qq.com','qq.com'], search:q=>'https://v.qq.com/x/search/?q='+encodeURIComponent(q), home:'https://v.qq.com/'},
    {id:'youku', name:'优酷', hosts:['youku.com'], search:q=>'https://so.youku.com/search_video/q_'+encodeURIComponent(q), home:'https://www.youku.com/'},
    {id:'mgtv', name:'芒果TV', hosts:['mgtv.com'], search:q=>'https://so.mgtv.com/so?k='+encodeURIComponent(q), home:'https://www.mgtv.com/'},
    {id:'bilibili', name:'哔哩哔哩', hosts:['bilibili.com'], search:q=>'https://search.bilibili.com/bangumi?keyword='+encodeURIComponent(q), home:'https://www.bilibili.com/'},
    {id:'migu', name:'咪咕视频', hosts:['miguvideo.com'], search:q=>'https://www.miguvideo.com/p/search/'+encodeURIComponent(q), home:'https://www.miguvideo.com/'}
];
function platformEsc(x){return String(x||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function openPlatformSearch(platformId, title){
    const p=PLATFORMS.find(x=>x.id===platformId); if(!p||!title) return;
    localStorage.setItem('lastPlatform', platformId);
    window.open(p.search(title), '_blank', 'noopener');
}
function renderPlatformTags(tagContainer){
    tagContainer.innerHTML='';
    const back=document.createElement('button');
    back.className='py-1.5 px-3.5 rounded text-sm font-medium bg-[#1a1a1a] text-gray-300 hover:bg-pink-700 hover:text-white border border-[#333]';
    back.textContent='← 返回';
    back.onclick=function(){doubanRenderGen++;doubanMovieTvCurrentSwitch='movie';doubanCurrentTag='热门';doubanPageStart=0;document.getElementById('douban-movie-toggle')?.classList.add('bg-pink-600','text-white');renderDoubanTags();renderRecommend(doubanCurrentTag,doubanPageSize,0);};
    tagContainer.appendChild(back);
    const cur=document.createElement('button');
    cur.className='py-1.5 px-3.5 rounded text-sm font-medium bg-pink-600 text-white border border-white';
    cur.textContent='平台直达';
    tagContainer.appendChild(cur);
}
async function renderPlatformPanel(){
    const gen=doubanRenderGen;
    const container=document.getElementById('douban-results'); if(!container) return;
    // 免输入: 按平台分组拉热门列表, 点条目直达官方页; 平台榜单接口失败时用豆瓣热门兜底
    const feeds=[
      {pid:'iqiyi', tag:'热门', type:'movie'},
      {pid:'tencent', tag:'热门', type:'tv'},
      {pid:'youku', tag:'最新', type:'movie'},
      {pid:'mgtv', tag:'综艺', type:'tv'},
      {pid:'bilibili', tag:'日本动画', type:'tv'},
      {pid:'migu', tag:'国产剧', type:'tv'}
    ];
    container.innerHTML='<div class="col-span-full text-center py-4 text-gray-400">加载各平台热门列表...</div>';
    const sections=feeds.map(f=>{
        const plat=PLATFORMS.find(x=>x.id===f.pid);
        const sec=document.createElement('div');
        sec.className='col-span-full mb-4';
        sec.innerHTML=`<div class="flex items-center justify-between mb-2"><span class="text-white font-bold">${plat.name} 热门</span><a class="text-pink-400 text-sm" href="${plat.home}" target="_blank" rel="noopener">打开${plat.name} ›</a></div><div class="grid grid-cols-4 gap-2" data-feed="${f.pid}"><span class="text-gray-500 text-sm col-span-full">加载中...</span></div>`;
        return sec;
    });
    container.innerHTML='';
    sections.forEach(sec=>container.appendChild(sec));
    const backup=document.createElement('div');
    backup.className='col-span-full mt-2';
    backup.innerHTML=`<details><summary class="text-gray-500 text-sm cursor-pointer">备用: 手动搜片名</summary><div class="flex gap-2 mt-2"><input id="platform-q" class="flex-1 min-w-0 bg-black text-white border border-[#444] rounded px-3 py-2" placeholder="输入片名"><button id="platform-go" class="px-3 py-2 rounded bg-pink-600 text-white">去${PLATFORMS.find(x=>x.id===(localStorage.getItem('lastPlatform')||'iqiyi')).name}搜</button></div></details>`;
    container.appendChild(backup);
    backup.querySelector('#platform-go').onclick=()=>{
        const q=backup.querySelector('#platform-q').value.trim(); if(!q) return;
        openPlatformSearch(localStorage.getItem('lastPlatform')||'iqiyi', q);
    };
    await Promise.allSettled(feeds.map(async f=>{
        const plat=PLATFORMS.find(x=>x.id===f.pid);
        let items=[];
        try{
            if(f.pid==='bilibili'){
                const d=await fetchDoubanData('https://api.bilibili.com/pgc/web/rank/list?season_type=1',4000,true);
                items=((d.result&&d.result.list)||[]).map(it=>({title:it.title,cover:it.cover,url:it.url})).filter(it=>it.title);
            }
        }catch(e){}
        if(!items.length){
            const d=await fetchDoubanData('https://movie.douban.com/j/search_subjects?type='+f.type+'&tag='+encodeURIComponent(f.tag)+'&sort=recommend&page_limit=8&page_start=0',6000,true);
            items=(d.subjects||[]).map(it=>({title:it.title,cover:it.cover,rate:it.rate}));
        }
        if(gen!==doubanRenderGen||doubanMovieTvCurrentSwitch!=='platform') return;
        const grid=container.querySelector(`[data-feed="${f.pid}"]`); if(!grid) return;
        grid.innerHTML='';
        items.slice(0,8).forEach(it=>{
            const a=document.createElement('a');
            a.href=it.url||plat.search(it.title); a.target='_blank'; a.rel='noopener';
            a.className='block bg-[#1a1a1a] border border-[#333] rounded overflow-hidden hover:border-pink-500';
            a.onclick=()=>localStorage.setItem('lastPlatform',f.pid);
            let _h=localStorage.getItem('proxyAuthHash')||''; if(!_h){try{_h=JSON.parse(localStorage.getItem('passwordVerified')||'{}').passwordHash||'';}catch(e){}} if(!_h&&window.__ENV__&&window.__ENV__.PASSWORD)_h=window.__ENV__.PASSWORD; const coverUrl=it.cover?(PROXY_URL+encodeURIComponent(it.cover)+(_h?`?auth=${encodeURIComponent(_h)}&t=${Date.now()}`:'')):''; const cover=coverUrl?`<img src="${platformEsc(coverUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" class="w-full aspect-[3/4] object-cover" onerror="this.style.display='none'">`:'';
            a.innerHTML=`${cover}<div class="p-1.5 text-xs text-gray-200 truncate">${platformEsc(it.title)}</div>${it.rate?`<div class="px-1.5 pb-1.5 text-xs text-amber-400">★ ${platformEsc(it.rate)}</div>`:''}`;
            grid.appendChild(a);
        });
        if(!grid.children.length) grid.innerHTML='<span class="text-gray-500 text-sm col-span-full">暂无列表, 点上方打开平台</span>';
    }));
}
