package rw.internconnect.internship;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
@Service
public class InternshipService {
    private final InternshipRepository repository;
    public InternshipService(InternshipRepository repository){this.repository=repository;}
    public List<InternshipDtos.Response> published(){return repository.findByStatusOrderByCreatedAtDesc("PUBLISHED").stream().map(this::dto).toList();}
    public InternshipDtos.Response get(String id){return repository.findById(id).filter(i->"PUBLISHED".equals(i.getStatus())).map(this::dto).orElseThrow(()->new ResponseStatusException(HttpStatus.NOT_FOUND,"Opportunity not found"));}
    public InternshipDtos.Response create(InternshipDtos.CreateRequest r,String email){
        Internship i=new Internship();i.setCompanySupervisorEmail(email);i.setTitle(r.title());i.setCompanyName(r.companyName());
        i.setDescription(r.description());i.setProgramme(r.programme());i.setLocation(r.location());i.setRequirements(r.requirements());
        return dto(repository.save(i));
    }
    private InternshipDtos.Response dto(Internship i){return new InternshipDtos.Response(i.getId(),i.getTitle(),i.getCompanyName(),i.getDescription(),i.getProgramme(),i.getLocation(),i.getRequirements(),i.getStatus(),i.getCreatedAt().toString());}
}
